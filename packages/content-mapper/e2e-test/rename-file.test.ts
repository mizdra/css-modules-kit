import dedent from 'dedent';
import { expect, test } from 'vite-plus/test';
import { buildTSConfigJSON } from '../src/test/builder.js';
import { fixtureDir, setupFixture } from './test-util/fixture.js';
import { formatPath, launchLanguageClient } from './test-util/language-client.js';

const client = await launchLanguageClient(fixtureDir);

test('renames the imported file from the specifier of an all token importer', async () => {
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

test('rewrites the specifiers of a TS-side import statement and all token importers when the CSS module is moved', async () => {
  const { iff, getFileSpan } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'index.ts': `import styles from './b.module.css';`,
    'a.module.css': dedent`
      @import './b.module.css';
      @import url(./b.module.css);
    `,
    'b.module.css': `.b_1 { color: red; }`,
  });
  await client.sendDidOpen([iff.paths['index.ts'], iff.paths['a.module.css']]);

  const edits = await client.sendWillRenameFiles({
    oldFile: iff.paths['b.module.css'],
    newFile: iff.join('dir/b.module.css'),
  });

  expect(edits).toStrictEqual([
    { ...getFileSpan('a.module.css', './b.module.css', { index: 0 }), newText: './dir/b.module.css' },
    { ...getFileSpan('a.module.css', './b.module.css', { index: 1 }), newText: './dir/b.module.css' },
    { ...getFileSpan('index.ts', './b.module.css'), newText: './dir/b.module.css' },
  ]);
});
