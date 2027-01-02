import type { AllTokenImporter, DiagnosticWithLocation, LocalTokenReference, Token } from '@css-modules-kit/core';
import { isCSSModuleFile, isURLSpecifier, parseCSSModule, validateTokenName } from '@css-modules-kit/core';
import { SpanMapFeature, SpanMapKind } from 'typescript/ast';
import type { ContentMapperOptions } from './options.js';
import type { MapperDiagnostic, SpanMapping } from './protocol.js';

export interface TransformOutput {
  text: string;
  mappings: SpanMapping[];
  diagnostics: MapperDiagnostic[];
}

/** Transforms a CSS file into TypeScript text for the content mapper protocol. */
export function transformCSS(fileName: string, content: string, options: ContentMapperOptions): TransformOutput {
  if (!isCSSModuleFile(fileName)) {
    return { text: 'export {};\n', mappings: [], diagnostics: [] };
  }
  const cssModule = parseCSSModule(content, { fileName, ...options, namedExports: false });
  const localTokens = cssModule.localTokens.filter((token) => isValidTokenName(token.name));
  const localTokenReferences = cssModule.tokenReferences.filter(
    (reference): reference is LocalTokenReference => reference.type === 'local' && isValidTokenName(reference.name),
  );
  // URL specifiers are excluded because they are typically resolved at runtime.
  const allTokenImporters = cssModule.tokenImporters.filter(
    (importer): importer is AllTokenImporter => importer.type === 'all' && !isURLSpecifier(importer.from),
  );
  return {
    ...generateText(content, localTokens, localTokenReferences, allTokenImporters),
    diagnostics: convertDiagnostics(cssModule.diagnostics, content),
  };
}

function isValidTokenName(name: string): boolean {
  return validateTokenName(name, { namedExports: false }) === undefined;
}

type Statement =
  | { type: 'token'; token: Token }
  | { type: 'localTokenReference'; reference: LocalTokenReference }
  | { type: 'allTokenImporter'; importer: AllTokenImporter; bindingName: string };

function getStatementOffset(statement: Statement): number {
  if (statement.type === 'token') return statement.token.loc.start.offset;
  if (statement.type === 'localTokenReference') return statement.reference.loc.start.offset;
  return statement.importer.fromLoc.start.offset;
}

function generateText(
  content: string,
  localTokens: Token[],
  localTokenReferences: LocalTokenReference[],
  allTokenImporters: AllTokenImporter[],
): Pick<TransformOutput, 'text' | 'mappings'> {
  let text = '';
  const mappings: SpanMapping[] = [];
  const importerStatements = allTokenImporters.map((importer, i) => ({
    type: 'allTokenImporter' as const,
    importer,
    bindingName: `__import_${i}`,
  }));

  if (importerStatements.length > 0) {
    // The type of an unresolvable import is `any`, which would turn the whole type of `styles` into `any`.
    // Therefore, `any` is replaced with `{}`.
    text += 'type BlockErrorType<T> = [0] extends [1 & T] ? {} : T;\n';
    // A specifier may resolve to a file without a default export, such as a non-module CSS file. It imports no tokens.
    text += 'type StylesOf<T> = BlockErrorType<T> extends { default: infer S } ? BlockErrorType<S> : {};\n';
  }

  text += 'declare const ';
  // Generates a mapping so that Go to Definition on `styles` in `import styles from '...'`
  // jumps to the start of the CSS file.
  mappings.push([text.length, 'styles'.length, 0, 0, SpanMapKind.Atom, SpanMapFeature.Definition]);
  const stylesTypes = [
    ...(localTokens.length > 0 ? ['Styles'] : []),
    ...importerStatements.map(({ bindingName }) => `StylesOf<typeof ${bindingName}>`),
  ];
  text += `styles: ${stylesTypes.length > 0 ? stylesTypes.join(' & ') : '{}'};\n`;

  function appendLocalToken({ name, loc }: Token): void {
    text += 'interface Styles { readonly ';
    // The span includes the quotes because go-to-definition works only when the quotes are mapped as well.
    // Rename is not enabled because TypeScript writes rename edits back only through a Verbatim span.
    mappings.push([
      text.length,
      name.length + 2,
      loc.start.offset,
      name.length,
      SpanMapKind.Atom,
      SpanMapFeature.Definition | SpanMapFeature.References | SpanMapFeature.DocumentHighlights,
    ]);
    text += `'${name}': string }\n`;
    // A reference to the token, which exists only to provide a Verbatim mapping that writes rename edits back.
    text += "styles['";
    mappings.push([
      text.length,
      name.length,
      loc.start.offset,
      name.length,
      SpanMapKind.Verbatim,
      SpanMapFeature.Rename,
    ]);
    text += `${name}'];\n`;
  }

  function appendLocalTokenReference({ name, loc }: LocalTokenReference): void {
    // `styles['unknownToken']` is reported by TypeScript as TS7053. It is not reported when `noImplicitAny` is
    // `false`, but this is acceptable because few projects set it to `false`.
    //
    // TypeScript reports TS7053 on the whole element access. Therefore, we add zero-width spans at both ends of the
    // element access to map TS7053 to the position of the token reference in the CSS.
    mappings.push([text.length, 0, loc.start.offset, 0, SpanMapKind.Atom, SpanMapFeature.None]);
    text += "styles['";
    mappings.push([
      text.length,
      name.length,
      loc.start.offset,
      name.length,
      SpanMapKind.Verbatim,
      SpanMapFeature.Definition | SpanMapFeature.References | SpanMapFeature.DocumentHighlights | SpanMapFeature.Rename,
    ]);
    text += `${name}']`;
    mappings.push([text.length, 0, loc.end.offset, 0, SpanMapKind.Atom, SpanMapFeature.None]);
    text += ';\n';
  }

  function appendAllTokenImporter({ from, fromLoc }: AllTokenImporter, bindingName: string): void {
    // The quote character of the CSS is reused because the specifier may contain the other one, like `"./it's.module.css"`.
    // The specifier has no quotes when it is written as `url(./a.module.css)`.
    const quote = content[fromLoc.start.offset - 1] === '"' ? '"' : "'";
    text += `import * as ${bindingName} from `;
    // TypeScript reports an unresolvable specifier on the string literal including the quotes. Therefore, we add
    // zero-width spans at both ends of the literal to map it to the position of the specifier in the CSS.
    mappings.push([text.length, 0, fromLoc.start.offset, 0, SpanMapKind.Atom, SpanMapFeature.None]);
    text += quote;
    mappings.push([
      text.length,
      from.length,
      fromLoc.start.offset,
      from.length,
      SpanMapKind.Verbatim,
      SpanMapFeature.Definition | SpanMapFeature.References | SpanMapFeature.DocumentHighlights | SpanMapFeature.Rename,
    ]);
    text += `${from}${quote}`;
    mappings.push([text.length, 0, fromLoc.end.offset, 0, SpanMapKind.Atom, SpanMapFeature.None]);
    text += ';\n';
  }

  const statements: Statement[] = [
    ...importerStatements,
    ...localTokens.map((token): Statement => ({ type: 'token', token })),
    ...localTokenReferences.map((reference): Statement => ({ type: 'localTokenReference', reference })),
  ].toSorted((a, b) => getStatementOffset(a) - getStatementOffset(b));
  for (const statement of statements) {
    if (statement.type === 'token') {
      appendLocalToken(statement.token);
    } else if (statement.type === 'localTokenReference') {
      appendLocalTokenReference(statement.reference);
    } else {
      appendAllTokenImporter(statement.importer, statement.bindingName);
    }
  }
  text += 'export default styles;\n';
  return { text, mappings };
}

// Core diagnostics have no code of their own, so they all share the code 0.
// Codes for each kind of diagnostic will start from 1.
const CSS_MODULE_DIAGNOSTIC_CODE = 0;

function convertDiagnostics(diagnostics: DiagnosticWithLocation[], content: string): MapperDiagnostic[] {
  return (
    diagnostics
      // A mapper diagnostic has no severity and is always reported as an error.
      .filter((diagnostic) => diagnostic.category === 'error')
      .map((diagnostic) => ({
        messageText: diagnostic.text,
        start: toOffset(content, diagnostic.start.line, diagnostic.start.column),
        length: diagnostic.length,
        code: CSS_MODULE_DIAGNOSTIC_CODE,
      }))
  );
}

/** Converts a 1-based line/column position into a UTF-16 offset. */
function toOffset(text: string, line: number, column: number): number {
  let lineStart = 0;
  for (let currentLine = 1; currentLine < line; currentLine++) {
    const newlineIndex = text.indexOf('\n', lineStart);
    if (newlineIndex === -1) break;
    lineStart = newlineIndex + 1;
  }
  return Math.min(lineStart + column - 1, text.length);
}
