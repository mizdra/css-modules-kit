import { expect, test } from 'vite-plus/test';
import { buildTSConfigJSON } from '../src/test/builder.js';
import { fixtureDir, setupFixture } from './test-util/fixture.js';
import { formatPath, launchLanguageClient } from './test-util/language-client.js';

const client = await launchLanguageClient(fixtureDir);

test('reports the specified file as the file to rename from the specifier of an all token importer', async () => {
  const { iff, getFileLocation } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'a.module.css': `@import './b.module.css';`,
    'b.module.css': '',
  });
  await client.sendDidOpen([iff.paths['a.module.css']]);

  const { fileRenames } = await client.sendRename(
    getFileLocation('a.module.css', 'b.module.css'),
    'renamed.module.css',
  );

  expect(fileRenames).toStrictEqual([
    { oldFile: formatPath(iff.paths['b.module.css']), newFile: formatPath(iff.join('renamed.module.css')) },
  ]);
});

test('rewrites the specifier of a TS-side import statement when the CSS module is renamed', async () => {
  const { iff, getFileSpan } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'index.ts': `import styles from './a.module.css';`,
    'a.module.css': '',
  });
  await client.sendDidOpen([iff.paths['index.ts']]);

  const edits = await client.sendWillRenameFiles({
    oldFile: iff.paths['a.module.css'],
    newFile: iff.join('aa.module.css'),
  });

  expect(edits).toStrictEqual([{ ...getFileSpan('index.ts', './a.module.css'), newText: './aa.module.css' }]);
});

test('rewrites the specifier of an all token importer when the CSS module is renamed', async () => {
  const { iff, getFileSpan } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'a.module.css': `@import './b.module.css';`,
    'b.module.css': `.b_1 { color: red; }`,
  });
  await client.sendDidOpen([iff.paths['a.module.css']]);

  const edits = await client.sendWillRenameFiles({
    oldFile: iff.paths['b.module.css'],
    newFile: iff.join('bb.module.css'),
  });

  expect(edits).toStrictEqual([{ ...getFileSpan('a.module.css', './b.module.css'), newText: './bb.module.css' }]);
});
