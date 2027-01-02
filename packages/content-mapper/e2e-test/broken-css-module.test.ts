import dedent from 'dedent';
import { expect, test } from 'vite-plus/test';
import { buildTSConfigJSON } from '../src/test/builder.js';
import { fixtureDir, setupFixture } from './test-util/fixture.js';
import { launchLanguageClient } from './test-util/language-client.js';

const client = await launchLanguageClient(fixtureDir);

test('returns the token definition even when the file contains invalid syntax elsewhere', async () => {
  const { iff, getFileLocation, getFileSpan } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'index.ts': dedent`
      import styles from './a.module.css';
      styles.a_1;
    `,
    'a.module.css': dedent`
      .a_1 { color: red; }
      .a_2 {
    `,
  });
  await client.sendDidOpen([iff.paths['index.ts']]);

  const definitions = await client.sendDefinition(getFileLocation('index.ts', 'a_1'));

  expect(definitions).toStrictEqual([getFileSpan('a.module.css', 'a_1')]);
});

test('returns success responses even when a token does not exist', async () => {
  const { iff, getFileLocation } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'a.module.css': `.a_1 { composes: a_2; }`,
  });
  await client.sendDidOpen([iff.paths['a.module.css']]);

  const origin = getFileLocation('a.module.css', 'a_2');
  await expect.soft(client.sendDefinition(origin)).resolves.toBeDefined();
  await expect.soft(client.sendReferences(origin)).resolves.toBeDefined();
  await expect.soft(client.sendRename(origin)).resolves.toBeDefined();
});

// NOTE: TypeScript reports the cycle, and the type of `styles` in the cycle becomes `any`. Supporting the cycle would make
// the generated code complex, so only the absence of crashes is guaranteed.
test('returns success responses even when all token importers form a cycle', async () => {
  const { iff, getFileLocation } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'index.ts': dedent`
      import styles from './a.module.css';
      styles.b_1;
    `,
    'a.module.css': `@import './b.module.css';`,
    'b.module.css': dedent`
      @import './a.module.css';
      .b_1 { color: red; }
    `,
  });
  await client.sendDidOpen([iff.paths['index.ts'], iff.paths['a.module.css'], iff.paths['b.module.css']]);

  const cases = [
    ['from the TS-side styles.<token>', getFileLocation('index.ts', 'b_1')],
    ['from the token definition', getFileLocation('b.module.css', 'b_1')],
    ['from the specifier of the first all token importer', getFileLocation('a.module.css', './b.module.css')],
    ['from the specifier of the second all token importer', getFileLocation('b.module.css', './a.module.css')],
  ] as const;
  for (const [name, origin] of cases) {
    await expect.soft(client.sendDefinition(origin), name).resolves.toBeDefined();
    await expect.soft(client.sendReferences(origin), name).resolves.toBeDefined();
    await expect.soft(client.sendRename(origin), name).resolves.toBeDefined();
  }
});

test('returns success responses even when the specifier of an all token importer cannot be resolved', async () => {
  const { iff, getFileLocation } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'a.module.css': `@import './unresolvable.module.css';`,
  });
  await client.sendDidOpen([iff.paths['a.module.css']]);

  const origin = getFileLocation('a.module.css', './unresolvable.module.css');
  await expect.soft(client.sendDefinition(origin)).resolves.toBeDefined();
  await expect.soft(client.sendReferences(origin)).resolves.toBeDefined();
  await expect.soft(client.sendRename(origin)).resolves.toBeDefined();
});
