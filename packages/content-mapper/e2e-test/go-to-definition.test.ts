import dedent from 'dedent';
import { expect, test } from 'vite-plus/test';
import { buildTSConfigJSON } from '../src/test/builder.js';
import { fixtureDir, setupFixture } from './test-util/fixture.js';
import { type FileSpan, formatPath, launchLanguageClient } from './test-util/language-client.js';

const client = await launchLanguageClient(fixtureDir);

function fileHeadSpan(path: string): FileSpan {
  return { file: formatPath(path), range: { start: { line: 0, character: 0 }, end: { line: 0, character: 0 } } };
}

test('returns the token definition when the token is defined once', async () => {
  const { iff, getFileLocation, getFileSpan } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'index.ts': dedent`
      import styles from './a.module.css';
      styles.a_1;
      styles['a_1'];
    `,
    'a.module.css': `.a_1 { color: red; }`,
  });
  await client.sendDidOpen([iff.paths['index.ts'], iff.paths['a.module.css']]);

  const cases = [
    ['from the TS-side styles.<token>', getFileLocation('index.ts', 'a_1', 0)],
    ["from the TS-side styles['<token>']", getFileLocation('index.ts', 'a_1', 1)],
    ['from the token definition', getFileLocation('a.module.css', 'a_1')],
  ] as const;
  const expected = [getFileSpan('a.module.css', 'a_1')];
  for (const [name, origin] of cases) {
    const definitions = await client.sendDefinition(origin);
    expect.soft(definitions, name).toStrictEqual(expected);
  }
});

test('returns every token definition when the token is defined multiple times', async () => {
  const { iff, getFileLocation, getFileSpan } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'index.ts': dedent`
      import styles from './a.module.css';
      styles.a_1;
    `,
    'a.module.css': dedent`
      .a_1 { color: red; }
      .a_1 { color: red; }
    `,
  });
  await client.sendDidOpen([iff.paths['index.ts'], iff.paths['a.module.css']]);

  const cases = [
    ['from the TS-side styles.<token>', getFileLocation('index.ts', 'a_1')],
    ['from the first token definition', getFileLocation('a.module.css', 'a_1', 0)],
    ['from the second token definition', getFileLocation('a.module.css', 'a_1', 1)],
  ] as const;
  const expected = [getFileSpan('a.module.css', 'a_1', { index: 0 }), getFileSpan('a.module.css', 'a_1', { index: 1 })];
  for (const [name, origin] of cases) {
    const definitions = await client.sendDefinition(origin);
    expect.soft(definitions, name).toStrictEqual(expected);
  }
});

test('follows an all token importer to the token definition', async () => {
  const { iff, getFileLocation, getFileSpan } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'index.ts': dedent`
      import styles from './a.module.css';
      styles.b_1;
    `,
    'a.module.css': `@import './b.module.css';`,
    'b.module.css': `.b_1 { color: red; }`,
  });
  await client.sendDidOpen([iff.paths['index.ts'], iff.paths['a.module.css'], iff.paths['b.module.css']]);

  const cases = [
    ['from the TS-side styles.<token>', getFileLocation('index.ts', 'b_1')],
    ['from the token definition', getFileLocation('b.module.css', 'b_1')],
  ] as const;
  const expected = [getFileSpan('b.module.css', 'b_1')];
  for (const [name, origin] of cases) {
    const definitions = await client.sendDefinition(origin);
    expect.soft(definitions, name).toStrictEqual(expected);
  }
});

test('follows a chain of all token importers to the token definition', async () => {
  const { iff, getFileLocation, getFileSpan } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'index.ts': dedent`
      import styles from './a.module.css';
      styles.c_1;
    `,
    'a.module.css': `@import './b.module.css';`,
    'b.module.css': `@import './c.module.css';`,
    'c.module.css': `.c_1 { color: red; }`,
  });
  await client.sendDidOpen([
    iff.paths['index.ts'],
    iff.paths['a.module.css'],
    iff.paths['b.module.css'],
    iff.paths['c.module.css'],
  ]);

  const definitions = await client.sendDefinition(getFileLocation('index.ts', 'c_1'));

  expect(definitions).toStrictEqual([getFileSpan('c.module.css', 'c_1')]);
});

test('returns the head of the imported file from the styles binding and the specifier of a TS-side import statement', async () => {
  const { iff, getFileLocation } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'index.ts': `import styles from './a.module.css';`,
    'a.module.css': '',
  });
  await client.sendDidOpen([iff.paths['index.ts'], iff.paths['a.module.css']]);

  const cases = [
    ['from the styles binding', getFileLocation('index.ts', 'styles')],
    ['from the specifier', getFileLocation('index.ts', "'./a.module.css'")],
  ] as const;
  const expected = [fileHeadSpan(iff.paths['a.module.css'])];
  for (const [name, origin] of cases) {
    const definitions = await client.sendDefinition(origin);
    expect.soft(definitions, name).toStrictEqual(expected);
  }
});

test('returns the token definition from a local token reference', async () => {
  const { iff, getFileLocation, getFileSpan } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'a.module.css': dedent`
      .a_1 { color: red; }
      .a_2 { composes: a_1; }
    `,
  });
  await client.sendDidOpen([iff.paths['a.module.css']]);

  const definitions = await client.sendDefinition(getFileLocation('a.module.css', 'a_1', 1));

  expect(definitions).toStrictEqual([getFileSpan('a.module.css', 'a_1', { index: 0 })]);
});

// NOTE: Unlike ts-plugin, the opening quote of the specifier has no definition. We allow it to keep the implementation simple.
test('returns the head of the specified file from the specifier of an all token importer', async () => {
  const { iff, getFileLocation } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'a.module.css': `@import './b.module.css';`,
    'b.module.css': '',
  });
  await client.sendDidOpen([iff.paths['a.module.css'], iff.paths['b.module.css']]);

  const definitions = await client.sendDefinition(getFileLocation('a.module.css', './b.module.css'));

  expect(definitions).toStrictEqual([fileHeadSpan(iff.paths['b.module.css'])]);
});

// NOTE: Unlike ts-plugin, the opening parenthesis of `url(...)` has no definition.
test('returns the head of the specified file from a url() specifier', async () => {
  const { iff, getFileLocation } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'a.module.css': `@import url(./b.module.css);`,
    'b.module.css': '',
  });
  await client.sendDidOpen([iff.paths['a.module.css'], iff.paths['b.module.css']]);

  const definitions = await client.sendDefinition(getFileLocation('a.module.css', './b.module.css'));

  expect(definitions).toStrictEqual([fileHeadSpan(iff.paths['b.module.css'])]);
});
