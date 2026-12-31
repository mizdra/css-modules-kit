import type { CSSModule, TokenImporter, TokenReference } from '@css-modules-kit/core';
import { parseCSSModule, validateTokenName } from '@css-modules-kit/core';
import ts from 'typescript';
import { describe, expect, test } from 'vite-plus/test';
import { generateDts, type GenerateDtsOptions } from './dts-generator.js';
import { createExportBuilder } from './export-builder.js';
import { join } from './path.js';

interface Example {
  text: string;
  /** The names that the CSS module exports. */
  names: string[];
  /** The type of the names. The default is `string`. */
  type?: 'any';
}

const examples: Record<string, Example> = {
  '/empty.module.css': { text: '', names: [] },
  '/token.module.css': { text: '.a, .b-c {} .a {}', names: ['a', 'b-c'] },
  '/invalid-token.module.css': { text: '.a, .\\31, .__proto__ {}', names: ['a'] },
  '/all-token-importer.module.css': {
    text: '@import "./token.module.css"; @import "./named-token-importer.module.css"; .e {}',
    names: ['a', 'b-c', 'd', 'e'],
  },
  '/all-token-importer-of-missing-file.module.css': {
    text: '@import "./missing.css"; @import "https://example.com/a.css"; .a {}',
    names: ['a'],
  },
  '/named-token-importer.module.css': { text: '@value a, b-c as d from "./token.module.css";', names: ['a', 'd'] },
  '/named-token-importer-of-missing-file.module.css': {
    text: '@value a, b-c as d from "./missing.css";',
    names: ['a', 'd'],
    type: 'any',
  },
  '/invalid-named-token-importer.module.css': {
    text: '@value a, a as \\31, \\31, __proto__ from "./token.module.css";',
    names: ['a'],
  },
  '/token-reference.module.css': {
    text: '.a { composes: a \\31; composes: a b-c \\31 from "./token.module.css"; }',
    names: ['a'],
  },
};

/** TypeScript infers `any` for the default exports of these files. */
const cyclicExamples: Record<string, Example> = {
  '/cyclic-1.module.css': { text: '@import "./cyclic-2.module.css"; .a {}', names: ['a', 'b'] },
  '/cyclic-2.module.css': { text: '@import "./cyclic-1.module.css"; .b {}', names: ['a', 'b'] },
};

/** An example for each kind of syntax. `[|` and `|]` enclose the ranges that language features work on. */
const mappingExamples: Record<
  'token' | `${TokenImporter['type']} token importer` | `${TokenReference['type']} token reference`,
  string
> = {
  'token': '.[|a|], .[|b|] {}',
  'all token importer': '@import [|"./b.module.css"|];',
  'named token importer': '@value [|a|], [|b|] as [|c|] from [|"./b.module.css"|];',
  'local token reference': '.[|a|] { composes: [|a|] [|b|]; }',
  'external token reference': '.[|a|] { composes: [|a|] [|b|] from [|"./b.module.css"|]; }',
};

const optionsList: GenerateDtsOptions[] = [true, false].flatMap((namedExports) =>
  [true, false].flatMap((prioritizeNamedImports) =>
    [true, false].map((forTsPlugin) => ({ namedExports, prioritizeNamedImports, forTsPlugin })),
  ),
);

function parse(fileName: string, text: string, { namedExports }: Pick<GenerateDtsOptions, 'namedExports'>): CSSModule {
  return parseCSSModule(text, { fileName, animation: true, dashedIdents: true, container: true, namedExports });
}

const libFiles = new Map<string, ts.SourceFile | undefined>();

function createProgram(files: Record<string, string>): ts.Program {
  const compilerOptions: ts.CompilerOptions = {
    lib: ['lib.es2022.d.ts'],
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    noEmit: true,
    skipLibCheck: false,
    strict: true,
    target: ts.ScriptTarget.ESNext,
    types: [],
  };
  const defaultHost = ts.createCompilerHost(compilerOptions);
  const host: ts.CompilerHost = {
    ...defaultHost,
    fileExists: (fileName) => fileName in files,
    getSourceFile: (fileName, languageVersion) => {
      if (fileName in files) return ts.createSourceFile(fileName, files[fileName]!, languageVersion);
      if (!libFiles.has(fileName)) libFiles.set(fileName, defaultHost.getSourceFile(fileName, languageVersion));
      return libFiles.get(fileName);
    },
  };
  return ts.createProgram(Object.keys(files), compilerOptions, host);
}

function mark(text: string, offsets: number[], lengths: number[]): string {
  const ranges = offsets.map((offset, i) => ({ start: offset, end: offset + lengths[i]! }));
  return ranges
    .toSorted((a, b) => b.start - a.start)
    .reduce((acc, { start, end }) => `${acc.slice(0, start)}[|${acc.slice(start, end)}|]${acc.slice(end)}`, text);
}

test.each(optionsList)('exports the names with their types from type definitions with %o', (options) => {
  const files = options.namedExports ? { ...examples, ...cyclicExamples } : examples;
  const sources: Record<string, string> = {};
  for (const [fileName, { text, names }] of Object.entries(files)) {
    sources[`${fileName}.d.ts`] = generateDts(parse(fileName, text, options), options).text;
    sources[`${fileName}.test.ts`] = [
      options.namedExports ? `import * as styles from '.${fileName}';` : `import styles from '.${fileName}';`,
      'styles;',
      ...names.map((name) => `// @ts-expect-error The property is read-only.\nstyles['${name}'] = '';`),
    ].join('\n');
  }
  const program = createProgram(sources);
  const diagnostics = ts.getPreEmitDiagnostics(program);
  expect(diagnostics.map(({ file, messageText }) => ({ fileName: file?.fileName, messageText }))).toStrictEqual([]);

  const checker = program.getTypeChecker();
  for (const [fileName, { names, type = 'string' }] of Object.entries(files)) {
    const styles = program.getSourceFile(`${fileName}.test.ts`)!.statements[1] as ts.ExpressionStatement;
    const properties = checker.getPropertiesOfType(checker.getTypeAtLocation(styles.expression));
    const types = properties.map((property) => [
      property.name,
      checker.typeToString(checker.getTypeOfSymbol(property)),
    ]);
    expect(Object.fromEntries(types), fileName).toStrictEqual({
      ...Object.fromEntries(names.map((name) => [name, type])),
      // The default export for the completion of `styles`.
      ...(options.namedExports && options.forTsPlugin && !options.prioritizeNamedImports && { default: '{}' }),
    });
  }
});

test('includes the same names in the export records', () => {
  const files = { ...examples, ...cyclicExamples };
  const options = { namedExports: false };
  const cssModules = new Map(
    Object.entries(files).map(([fileName, { text }]) => [fileName, parse(fileName, text, options)]),
  );
  const exportBuilder = createExportBuilder({
    matchesPattern: () => true,
    getCSSModule: (path) => cssModules.get(path),
    resolver: (specifier) => join('/', specifier),
  });
  for (const [fileName, cssModule] of cssModules) {
    const names = exportBuilder.build(cssModule).allTokens;
    const validNames = names.filter((name) => validateTokenName(name, options) === undefined);
    expect(new Set(validNames), fileName).toStrictEqual(new Set(files[fileName]!.names));
  }
});

describe.each([true, false])('with `namedExports: %s`', (namedExports) => {
  test.each(Object.entries(mappingExamples))('maps each range of a %s once', (_name, example) => {
    const text = example.replaceAll(/\[\||\|\]/gu, '');
    const options = { namedExports, prioritizeNamedImports: false, forTsPlugin: true };
    const { mapping } = generateDts(parse('/a.module.css', text, options), options);
    expect(mark(text, mapping.sourceOffsets, mapping.lengths)).toBe(example);
  });
});
