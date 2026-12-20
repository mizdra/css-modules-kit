import dedent from 'dedent';
import { expect, test } from 'vite-plus/test';
import { buildTSConfigJSON } from '../src/test/builder.js';
import { fixtureDir, setupFixture } from './test-util/fixture.js';
import { launchLanguageClient } from './test-util/language-client.js';

const client = await launchLanguageClient(fixtureDir);

test('applies the options of the contentMappers entry', async () => {
  const { iff, getFileLocation, getFileSpan } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON({ dashedIdents: true }),
    'index.ts': dedent`
      import styles from './a.module.css';
      styles['--a_1'];
    `,
    'a.module.css': `.a_2 { --a_1: red; }`,
  });
  await client.sendDidOpen([iff.paths['index.ts']]);

  const definitions = await client.sendDefinition(getFileLocation('index.ts', '--a_1'));

  expect(definitions).toStrictEqual([getFileSpan('a.module.css', '--a_1')]);
});
