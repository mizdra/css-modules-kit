import dedent from 'dedent';
import { expect, test } from 'vite-plus/test';
import { buildTSConfigJSON } from '../src/test/builder.js';
import { fixtureDir, setupFixture } from './test-util/fixture.js';
import { DiagnosticSeverity, launchLanguageClient } from './test-util/language-client.js';

const client = await launchLanguageClient(fixtureDir);

test('reports an unknown property access on a styles binding', async () => {
  const { iff, getFileSpan } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'index.ts': dedent`
      import styles from './a.module.css';
      styles.unknown;
    `,
    'a.module.css': `.a_1 { color: red; }`,
  });
  await client.sendDidOpen([iff.paths['index.ts']]);

  const diagnostics = await client.sendDocumentDiagnostic(iff.paths['index.ts']);

  const { range } = getFileSpan('index.ts', 'unknown');
  expect(diagnostics).toStrictEqual([
    {
      range,
      severity: DiagnosticSeverity.Error,
      code: 2339,
      source: 'ts',
      // The `message` is not asserted because the message is owned by the TypeScript compiler, not the content mapper.
      message: expect.any(String),
    },
  ]);
});

test('types a token on the styles binding as a readonly string', async () => {
  const { iff, getFileSpan } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'index.ts': dedent`
      import styles from './a.module.css';
      const value: number = styles.a_1;
      styles.a_1 = '';
    `,
    'a.module.css': `.a_1 { color: red; }`,
  });
  await client.sendDidOpen([iff.paths['index.ts']]);

  const diagnostics = await client.sendDocumentDiagnostic(iff.paths['index.ts']);

  const value = getFileSpan('index.ts', 'value');
  const assignment = getFileSpan('index.ts', 'a_1', { index: 1 });
  expect(diagnostics).toStrictEqual([
    {
      range: value.range,
      severity: DiagnosticSeverity.Error,
      code: 2322,
      source: 'ts',
      message: "Type 'string' is not assignable to type 'number'.",
    },
    {
      range: assignment.range,
      severity: DiagnosticSeverity.Error,
      code: 2540,
      source: 'ts',
      message: "Cannot assign to 'a_1' because it is a read-only property.",
    },
  ]);
});

test('reports a local token reference to a token that is neither defined nor imported', async () => {
  const { iff, getFileSpan } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'a.module.css': dedent`
      @keyframes a_1 {}
      .a_2 { animation-name: a_1, a_3; }
    `,
  });
  await client.sendDidOpen([iff.paths['a.module.css']]);

  const diagnostics = await client.sendDocumentDiagnostic(iff.paths['a.module.css']);

  const { range } = getFileSpan('a.module.css', 'a_3');
  expect(diagnostics).toStrictEqual([
    {
      range,
      severity: DiagnosticSeverity.Error,
      code: 7053,
      source: 'ts',
      // The `message` is not asserted because the message is owned by the TypeScript compiler, not the content mapper.
      message: expect.any(String),
    },
  ]);
});

test('does not report the use of tokens imported by all token importers', async () => {
  const { iff } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'index.ts': dedent`
      import styles from './a.module.css';
      styles.b_1;
      styles.c_1;
    `,
    'a.module.css': dedent`
      @import './b.module.css';
      @import url(./c.module.css);
      .a_1 { composes: b_1 c_1; }
    `,
    'b.module.css': `.b_1 { color: red; }`,
    'c.module.css': `.c_1 { color: red; }`,
  });
  await client.sendDidOpen([iff.paths['index.ts'], iff.paths['a.module.css']]);

  for (const file of ['index.ts', 'a.module.css'] as const) {
    const diagnostics = await client.sendDocumentDiagnostic(iff.paths[file]);
    expect.soft(diagnostics, file).toStrictEqual([]);
  }
});

test('resolves the specifier of an all token importer in the same way as TypeScript', async () => {
  const { iff } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'package.json': `{ "imports": { "#b": "./b.module.css" } }`,
    'index.ts': dedent`
      import styles from './a.module.css';
      styles.b_1;
    `,
    'a.module.css': `@import '#b';`,
    'b.module.css': `.b_1 { color: red; }`,
  });
  await client.sendDidOpen([iff.paths['index.ts'], iff.paths['a.module.css']]);

  for (const file of ['index.ts', 'a.module.css'] as const) {
    const diagnostics = await client.sendDocumentDiagnostic(iff.paths[file]);
    expect.soft(diagnostics, file).toStrictEqual([]);
  }
});

test('reports no diagnostics for an all token importer of a non-module CSS file', async () => {
  const { iff } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'a.module.css': `@import './b.css';`,
    'b.css': `* { margin: 0; }`,
  });
  await client.sendDidOpen([iff.paths['a.module.css']]);

  const diagnostics = await client.sendDocumentDiagnostic(iff.paths['a.module.css']);

  expect(diagnostics).toStrictEqual([]);
});

test('reports an unresolvable specifier of an all token importer without disabling the check of unknown tokens', async () => {
  const { iff, getFileSpan } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'index.ts': dedent`
      import styles from './a.module.css';
      styles.a_1;
      styles.unknown;
    `,
    'a.module.css': dedent`
      @import './unresolvable-1.module.css';
      @import url(./unresolvable-2.module.css);
      .a_1 { color: red; }
    `,
  });
  await client.sendDidOpen([iff.paths['index.ts'], iff.paths['a.module.css']]);

  const cases = [
    [
      'a.module.css',
      [
        { code: 2307, range: getFileSpan('a.module.css', './unresolvable-1.module.css').range },
        { code: 2307, range: getFileSpan('a.module.css', './unresolvable-2.module.css').range },
      ],
    ],
    ['index.ts', [{ code: 2339, range: getFileSpan('index.ts', 'unknown').range }]],
  ] as const;
  for (const [file, expected] of cases) {
    const diagnostics = await client.sendDocumentDiagnostic(iff.paths[file]);
    expect
      .soft(
        diagnostics.map(({ code, range }) => ({ code, range })),
        file,
      )
      .toStrictEqual(expected);
  }
});
