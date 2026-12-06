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
