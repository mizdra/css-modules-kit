import dedent from 'dedent';
import { expect, test } from 'vite-plus/test';
import { buildTSConfigJSON } from '../src/test/builder.js';
import { fixtureDir, setupFixture } from './test-util/fixture.js';
import { launchLanguageClient } from './test-util/language-client.js';

const client = await launchLanguageClient(fixtureDir);

test('highlights every token definition from the token definition', async () => {
  const { iff, getFileLocation, getFileSpan } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'a.module.css': dedent`
      .a_1 { color: red; }
      .a_1 { color: red; }
    `,
  });
  await client.sendDidOpen([iff.paths['a.module.css']]);

  const highlights = await client.sendDocumentHighlight(getFileLocation('a.module.css', 'a_1', 0));

  expect(highlights).toStrictEqual([
    getFileSpan('a.module.css', 'a_1', { index: 0 }),
    getFileSpan('a.module.css', 'a_1', { index: 1 }),
  ]);
});

test('highlights a local token reference', async () => {
  const { iff, getFileLocation, getFileSpan } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'a.module.css': dedent`
      .a_1 { color: red; }
      .a_2 { composes: a_1; }
    `,
  });
  await client.sendDidOpen([iff.paths['a.module.css']]);

  const cases = [
    ['from the local token reference', getFileLocation('a.module.css', 'a_1', 1)],
    ['from the token definition', getFileLocation('a.module.css', 'a_1', 0)],
  ] as const;
  const expected = [getFileSpan('a.module.css', 'a_1', { index: 0 }), getFileSpan('a.module.css', 'a_1', { index: 1 })];
  for (const [name, origin] of cases) {
    const highlights = await client.sendDocumentHighlight(origin);
    expect.soft(highlights, name).toStrictEqual(expected);
  }
});
