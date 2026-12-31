import dedent from 'dedent';
import { expect, test } from 'vite-plus/test';
import { buildTSConfigJSON } from '../src/test/builder.js';
import { setupFixture } from './test-util/fixture.js';
import { launchTsserver } from './test-util/tsserver.js';

const tsserver = launchTsserver();

test('excludes generated .d.ts files from module resolution even when listed in rootDirs', async () => {
  const { iff, getFileSpan } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON({ compilerOptions: { rootDirs: ['.', 'generated'] } }),
    'index.ts': `import styles from './a.module.css';`,
    'generated/a.module.css.d.ts': dedent`
      const styles: {};
      export default styles;
    `,
  });
  await tsserver.sendUpdateOpen({ openFiles: [{ file: iff.paths['index.ts'] }] });

  const res = await tsserver.sendSemanticDiagnosticsSync({ file: iff.paths['index.ts'] });

  const { start, end } = getFileSpan('index.ts', `'./a.module.css'`);
  expect(res.body).toStrictEqual([
    {
      category: 'error',
      code: 2307,
      start,
      end,
      text: `Cannot find module './a.module.css' or its corresponding type declarations.`,
    },
  ]);
});

test('reports the import of a removed CSS module whose generated .d.ts file remains', async () => {
  const { iff, getFileSpan } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON({ compilerOptions: { paths: { '@/*': ['./*', './generated/*'] } } }),
    'a.module.css': `@import '@/b.module.css';`,
    'generated/b.module.css.d.ts': 'export {};',
  });
  await tsserver.sendUpdateOpen({ openFiles: [{ file: iff.paths['a.module.css'] }] });

  const res = await tsserver.sendSemanticDiagnosticsSync({ file: iff.paths['a.module.css'] });

  const { start, end } = getFileSpan('a.module.css', '@/b.module.css');
  expect(res.body).toStrictEqual([
    {
      category: 'error',
      code: 0,
      source: 'css-modules-kit',
      start,
      end,
      text: `Cannot import module '@/b.module.css'`,
    },
  ]);
});

test('resolves a module with rootDirs if `dtsOutDir` is the project directory', async () => {
  const { iff } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON({
      compilerOptions: { rootDirs: ['.', 'shared'] },
      cmkOptions: { dtsOutDir: '.' },
    }),
    'index.ts': `import './a';`,
    'shared/a.ts': 'export {};',
  });
  await tsserver.sendUpdateOpen({ openFiles: [{ file: iff.paths['index.ts'] }] });

  const res = await tsserver.sendSemanticDiagnosticsSync({ file: iff.paths['index.ts'] });

  expect(res.body).toStrictEqual([]);
});

// TODO: Exclude the generated files from the references. Rename Symbol also edits them.
test.fails('excludes generated .d.ts files from the references through a path-aliased import specifier', async () => {
  const { iff, getFileLocation, getFileSpan } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON({
      compilerOptions: { paths: { '@/*': ['./*'] }, rootDirs: ['.', 'generated'] },
    }),
    'a.module.css': `@value b_1 from '@/b.module.css';`,
    'b.module.css': `@value b_1: red;`,
    'generated/a.module.css.d.ts': dedent`
      declare const styles = {
        'b_1': (await import('@/b.module.css')).default['b_1'],
      } as const;
      export default styles;
    `,
  });
  await tsserver.sendUpdateOpen({ openFiles: [{ file: iff.paths['b.module.css'] }] });

  expect(await tsserver.sendReferences(getFileLocation('b.module.css', 'b_1'))).toStrictEqual([
    getFileSpan('a.module.css', 'b_1'),
    getFileSpan('b.module.css', 'b_1'),
  ]);
});
