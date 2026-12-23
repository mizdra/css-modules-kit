import type { DiagnosticWithLocation, LocalTokenReference, Token } from '@css-modules-kit/core';
import { isCSSModuleFile, parseCSSModule, validateTokenName } from '@css-modules-kit/core';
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
  return {
    ...generateText(localTokens, localTokenReferences),
    diagnostics: convertDiagnostics(cssModule.diagnostics, content),
  };
}

function isValidTokenName(name: string): boolean {
  return validateTokenName(name, { namedExports: false }) === undefined;
}

type Statement = { type: 'token'; token: Token } | { type: 'localTokenReference'; reference: LocalTokenReference };

function getStatementOffset(statement: Statement): number {
  return statement.type === 'token' ? statement.token.loc.start.offset : statement.reference.loc.start.offset;
}

function generateText(
  localTokens: Token[],
  localTokenReferences: LocalTokenReference[],
): Pick<TransformOutput, 'text' | 'mappings'> {
  let text = '';
  const mappings: SpanMapping[] = [];

  text += 'declare const ';
  // Generates a mapping so that Go to Definition on `styles` in `import styles from '...'`
  // jumps to the start of the CSS file.
  mappings.push([text.length, 'styles'.length, 0, 0, SpanMapKind.Atom, SpanMapFeature.Definition]);
  text += `styles: ${localTokens.length > 0 ? 'Styles' : '{}'};\n`;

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

  const statements: Statement[] = [
    ...localTokens.map((token): Statement => ({ type: 'token', token })),
    ...localTokenReferences.map((reference): Statement => ({ type: 'localTokenReference', reference })),
  ].toSorted((a, b) => getStatementOffset(a) - getStatementOffset(b));
  for (const statement of statements) {
    if (statement.type === 'token') {
      appendLocalToken(statement.token);
    } else {
      appendLocalTokenReference(statement.reference);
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
