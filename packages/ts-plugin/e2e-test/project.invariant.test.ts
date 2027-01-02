import { parseCSSModule } from '@css-modules-kit/core';
import { generateDts } from '@css-modules-kit/core-strada';
import dedent from 'dedent';
import { beforeAll, describe, expect, test } from 'vite-plus/test';
import { buildStylesImport, buildTSConfigJSON } from '../src/test/builder.js';
import { type GetFileSpanOptions, setupFixture } from './test-util/fixture.js';
import { compareFileSpans, launchTsserver } from './test-util/tsserver.js';

const tsserver = launchTsserver();

const cssModules = {
  'a.module.css': dedent`
    @import '@/b.module.css';
    @value c_1 as c_2 from './c.module.css';
    .a_1 { color: red; }
    .a_1 { composes: a_2; composes: c_1 from '@/c.module.css'; }
    .a_2 { color: red; }
  `,
  'b.module.css': '.b_1 { color: red; }',
  'c.module.css': '@value c_1: red;',
  'd.module.css': `@import './e.module.css';`,
  'e.module.css': `@import './d.module.css';`,
  'f.module.css': `@import './removed.module.css';`,
  'g.module.css': `@value g_1 as g_2 from './c.module.css';`,
  'h.module.css': `.h_1 { composes: h_2; }`,
  'i.module.css': `.i_1 { composes: i_2 from './c.module.css'; }`,
};

const tokens: { names: string[]; definitions: [file: string, name: string, options: GetFileSpanOptions][] }[] = [
  {
    names: ['a_1'],
    definitions: [
      ['a.module.css', 'a_1', { index: 0, context: '.a_1 { color: red; }' }],
      ['a.module.css', 'a_1', { index: 1, context: `.a_1 { composes: a_2; composes: c_1 from '@/c.module.css'; }` }],
    ],
  },
  { names: ['a_2'], definitions: [['a.module.css', 'a_2', { index: 1, context: '.a_2 { color: red; }' }]] },
  { names: ['b_1'], definitions: [['b.module.css', 'b_1', { context: '.b_1 { color: red; }' }]] },
  { names: ['c_1', 'c_2'], definitions: [['c.module.css', 'c_1', { context: '@value c_1: red' }]] },
];

/** The errors in the project. There is a CSS module for each kind of error. */
const errors = [
  { file: 'f.module.css', text: './removed.module.css', code: 0 },
  { file: 'g.module.css', text: 'g_1', code: 0 },
  { file: 'h.module.css', text: 'h_2', code: 0 },
  { file: 'i.module.css', text: 'i_2', code: 0 },
  { file: 'auto-import.ts', text: 'styles', code: 2304, fixName: 'import' },
  { file: 'index.tsx', text: `'./removed.module.css'`, code: 2307 },
  { file: 'index.tsx', text: 'a__1', code: 2551, fixName: 'fixMissingCSSRule' },
  { file: 'index.tsx', text: 'unknown', code: 2339, fixName: 'fixMissingCSSRule' },
  { file: 'index.tsx', text: 'className', code: 2322 },
];

interface ProjectOptions {
  namedExports: boolean;
  /** Whether `tsconfig.json` only references two tsconfigs that include the same files. */
  hasReferences: boolean;
}

function createSources({ namedExports }: ProjectOptions): Record<string, string> {
  return {
    ...cssModules,
    'global.css': '* { margin: 0; }',
    'auto-import.ts': 'styles;',
    'src/generated/styles.ts': 'export const styles = {};',
    'index.tsx': dedent`
      ${buildStylesImport('./a.module.css', { namedExports })}
      ${buildStylesImport('./removed.module.css', { namedExports, name: 'removedStyles' })}
      styles.a_1;
      styles['a_1'];
      styles.b_1;
      styles.c_2;
      styles.a__1;
      styles.unknown;
      const jsx = <div className />;
    `,
    'jsx.d.ts': 'declare namespace JSX { interface IntrinsicElements { div: { className?: string } } }',
  };
}

/** Generates the same files as `cmk` that ran before `removed.module.css` was removed. */
function createGeneratedFiles({ namedExports }: ProjectOptions): Record<string, string> {
  const entries = Object.entries({ ...cssModules, 'removed.module.css': '' }).map(([fileName, text]) => {
    const options = { animation: true, dashedIdents: false, container: false, namedExports };
    const cssModule = parseCSSModule(text, { fileName, ...options });
    const dts = generateDts(cssModule, { namedExports, prioritizeNamedImports: false, forTsPlugin: false });
    return [`generated/${fileName}.d.ts`, dts.text];
  });
  return Object.fromEntries(entries);
}

/** Creates the settings in `docs/get-started.md` and an import alias. */
function createTSConfigFiles({ namedExports, hasReferences }: ProjectOptions): Record<string, string> {
  const tsconfig = buildTSConfigJSON({
    compilerOptions: {
      jsx: 'preserve',
      module: 'esnext',
      moduleResolution: 'bundler',
      paths: { '@/*': ['./*'] },
      rootDirs: ['.', 'generated'],
      types: [],
    },
    cmkOptions: { namedExports },
  });
  if (!hasReferences) return { 'tsconfig.json': tsconfig };
  return {
    'tsconfig.json':
      '{ "files": [], "references": [{ "path": "tsconfig.app.json" }, { "path": "tsconfig.test.json" }] }',
    'tsconfig.app.json': tsconfig,
    'tsconfig.test.json': tsconfig,
  };
}

describe.each<ProjectOptions>([
  { namedExports: false, hasReferences: false },
  { namedExports: true, hasReferences: false },
  { namedExports: false, hasReferences: true },
  { namedExports: true, hasReferences: true },
])('namedExports: $namedExports, hasReferences: $hasReferences', async (options) => {
  const sources = createSources(options);
  const { iff, getFileSpan } = await setupFixture({
    ...sources,
    ...createGeneratedFiles(options),
    ...createTSConfigFiles(options),
  });

  beforeAll(async () => {
    // Insert the text of each file after tsserver analyzes the empty file. Results for the empty file must not remain.
    const files = Object.entries(sources).map(([path, text]) => ({ file: iff.join(path), text }));
    await tsserver.sendUpdateOpen({ openFiles: files.map(({ file }) => ({ file, fileContent: '' })) });
    await Promise.all(files.map(async ({ file }) => tsserver.sendSemanticDiagnosticsSync({ file })));
    const start = { line: 1, offset: 1 };
    await tsserver.sendUpdateOpen({
      changedFiles: files.map(({ file, text }) => ({
        fileName: file,
        textChanges: [{ start, end: start, newText: text }],
      })),
    });
    // The default timeout may not be enough on slow CI runners, because the hook also waits until tsserver starts.
  }, 30_000);

  test('reports only the errors in the project', async () => {
    const diagnostics = await Promise.all(
      Object.keys(sources).map(async (path) => {
        const file = iff.join(path);
        const syntactic = await tsserver.sendSyntacticDiagnosticsSync({ file });
        const semantic = await tsserver.sendSemanticDiagnosticsSync({ file });
        return [...syntactic.body!, ...semantic.body!].map((diagnostic) => ({ file, ...diagnostic }));
      }),
    );
    expect(diagnostics.flat()).toMatchObject(
      errors.map(({ file, text, code }) => ({ code, ...getFileSpan(file, text) })),
    );
  });

  test.each(errors.filter(({ fixName }) => fixName))(
    'offers the code fix $fixName for TS$code',
    async ({ file, text, code, fixName }) => {
      const { start, end } = getFileSpan(file, text);
      const actions = await tsserver.sendGetCodeFixes({
        file: iff.join(file),
        startLine: start.line,
        startOffset: start.offset,
        endLine: end.line,
        endOffset: end.offset,
        errorCodes: [code],
      });
      expect(actions).toContainEqual({ fixName, changes: expect.anything() });
      expect(JSON.stringify(actions)).not.toMatch(/generated\/\w+\.module\.css/u);
    },
  );

  test.each(tokens)('returns the same locations from every occurrence of $names', async ({ names, definitions }) => {
    const occurrences = Object.entries(sources)
      .flatMap(([file, text]) =>
        names.flatMap((name) =>
          text
            .split(name)
            .slice(1)
            .map((_, index) => getFileSpan(file, name, { index })),
        ),
      )
      .toSorted(compareFileSpans);
    expect(occurrences.length).toBeGreaterThan(definitions.length);

    const results = await Promise.all(
      occurrences.map(async ({ file, start }) => ({
        definitions: await tsserver.sendDefinitionAndBoundSpan({ file, ...start }),
        references: await tsserver.sendReferences({ file, ...start }),
        renameLocations: (await tsserver.sendRename({ file, ...start })).locs,
      })),
    );
    const expected = {
      definitions: definitions.map((args) => getFileSpan(...args)),
      references: occurrences,
      renameLocations: occurrences,
    };
    for (const [i, { file, start }] of occurrences.entries()) {
      expect.soft(results[i], `from ${file}:${start.line}:${start.offset}`).toStrictEqual(expected);
    }
  });

  test.each(['auto', 'double', 'single'] as const)(
    'suggests the tokens, the CSS modules and `className` with quotePreference: %s',
    async (quotePreference) => {
      await tsserver.sendConfigure({
        preferences: {
          autoImportFileExcludePatterns: ['**/a.module.css'],
          includeCompletionsForModuleExports: true,
          includeCompletionsWithInsertText: true,
          includeCompletionsWithSnippetText: true,
          jsxAttributeCompletionStyle: 'auto',
          quotePreference,
        },
      });
      const complete = async (file: string, text: string) =>
        tsserver.sendCompletionInfo({ file: iff.join(file), ...getFileSpan(file, text).end });

      const members = await complete('index.tsx', 'styles.unknown');
      expect(members.map(({ name }) => name).toSorted()).toStrictEqual(['a_1', 'a_2', 'b_1', 'c_2']);

      const styles = (await complete('auto-import.ts', 'styles')).filter(({ name }) => name === 'styles');
      expect(styles.map(({ source }) => source)).toStrictEqual([
        ...Object.keys(cssModules)
          .filter((path) => path !== 'a.module.css')
          .map((path) => `./${path}`),
        './src/generated/styles',
      ]);

      const attributes = await complete('index.tsx', 'className');
      expect(attributes).toMatchObject([{ name: 'className', insertText: 'className={$1}' }]);
    },
  );
});
