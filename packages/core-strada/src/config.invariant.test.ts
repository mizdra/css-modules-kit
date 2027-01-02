import ts from 'typescript';
import { expect, test } from 'vite-plus/test';
import { readConfigFile } from './config.js';
import { createMatchesPattern, getFileNamesByPattern } from './file.js';
import { join } from './path.js';
import { createIFF } from './test/fixture.js';

interface TSConfig {
  extends?: string | string[];
  include?: string[];
  exclude?: string[];
  /** The value of `outDir` and of `dtsOutDir`. */
  outDir?: string;
  /** The value of `strict` and of every boolean option in `cmkOptions`. */
  flag?: boolean;
}

/** The tsconfigs of a project whose directory is `app`. */
const examples: Record<string, Record<string, TSConfig>> = {
  'a tsconfig': { 'app/tsconfig.json': { include: ['src'], exclude: ['src/b.*'], outDir: './dist/', flag: true } },
  'a tsconfig with an absolute path': {
    'app/tsconfig.json': { outDir: join(import.meta.dirname, 'dist'), flag: true },
  },
  'a tsconfig without `include`': { 'app/tsconfig.json': { outDir: 'dist', flag: true } },
  'a tsconfig in a parent directory': { 'tsconfig.json': { include: ['app/src/*'], outDir: 'dist', flag: true } },
  'an extended tsconfig': {
    'app/tsconfig.json': { extends: '../base/tsconfig.json' },
    'base/tsconfig.json': { include: ['../app/src'], exclude: ['../app/src/b.*'], outDir: 'dist', flag: true },
  },
  'an overridden tsconfig': {
    'app/tsconfig.json': {
      extends: '../base/tsconfig.json',
      include: ['src'],
      exclude: [],
      outDir: 'dist',
      flag: false,
    },
    'base/tsconfig.json': { include: ['../app/src/sub'], exclude: ['../app/src/b.*'], outDir: 'dist', flag: true },
  },
  'an `extends` array': {
    'app/tsconfig.json': { extends: ['../base1/tsconfig.json', '../base2/tsconfig.json'] },
    'base1/tsconfig.json': { include: ['../app/src/sub'], outDir: 'dist', flag: true },
    'base2/tsconfig.json': { include: ['../app/src/*'], outDir: 'dist', flag: false },
  },
  'an `extends` chain': {
    'app/tsconfig.json': { extends: '../base1/tsconfig.json' },
    'base1/tsconfig.json': { extends: 'base2/tsconfig.json', flag: true },
    'node_modules/base2/tsconfig.json': { include: [`\${configDir}/src`], outDir: 'dist', flag: false },
  },
  'an extended tsconfig with `configDir`': {
    'app/tsconfig.json': { extends: '../base/tsconfig.json' },
    'base/tsconfig.json': {
      include: [`\${configDir}/src`],
      exclude: [`\${configDir}/src/b.*`],
      outDir: `\${configDir}/dist/`,
      flag: true,
    },
  },
  'an extended tsconfig of a package': {
    'app/tsconfig.json': { extends: ['base1', 'base2/tsconfig'] },
    'node_modules/base1/tsconfig.json': { include: [`\${configDir}/src`], outDir: 'dist', flag: true },
    'node_modules/base2/tsconfig.json': { exclude: [`\${configDir}/src/b.*`] },
  },
};

const sourceNames = [
  'app/a',
  'app/dist/a',
  'app/src/a',
  'app/src/b',
  'app/src/sub/a',
  'app/node_modules/package/a',
  'base/a',
];

test.each(Object.entries(examples))('reads %s in the same way as TypeScript', async (_name, tsconfigs) => {
  const emptyProject = await createIFF({ 'tsconfig.json': '{}' });
  const booleanOptions = Object.entries(readConfigFile(emptyProject.rootDir)).flatMap(([name, value]) =>
    typeof value === 'boolean' ? name : [],
  );
  expect(booleanOptions).toContain('enabled');

  const tsconfigFiles = Object.entries(tsconfigs).map(([path, { outDir, flag, ...rest }]) => [
    path,
    JSON.stringify({
      ...rest,
      compilerOptions: { outDir, strict: flag },
      cmkOptions: { dtsOutDir: outDir, ...Object.fromEntries(booleanOptions.map((name) => [name, flag])) },
    }),
  ]);
  const sourceFiles = sourceNames.flatMap((name) => [
    [`${name}.ts`, ''],
    [`${name}.module.css`, ''],
  ]);
  const iff = await createIFF(Object.fromEntries([...tsconfigFiles, ...sourceFiles]));

  const config = readConfigFile(iff.join('app'));
  const expected = ts.getParsedCommandLineOfConfigFile(
    ts.findConfigFile(iff.join('app'), (path) => ts.sys.fileExists(path))!,
    {},
    { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => {} },
  )!;
  const expectedFileNames = expected.fileNames.map((fileName) => fileName.replace(/\.ts$/u, '.module.css'));
  expect(expected.options).toMatchObject({ outDir: expect.any(String), strict: expect.any(Boolean) });
  expect(expectedFileNames).not.toHaveLength(0);

  const matchesPattern = createMatchesPattern(config);
  expect({
    ...config,
    fileNames: getFileNamesByPattern(config),
    matchedFileNames: sourceNames
      .map((name) => iff.join(`${name}.module.css`))
      .filter(matchesPattern)
      .toSorted(),
  }).toMatchObject({
    ...Object.fromEntries(booleanOptions.map((name) => [name, expected.options.strict])),
    dtsOutDir: expected.options.outDir,
    fileNames: expectedFileNames,
    matchedFileNames: expectedFileNames.toSorted(),
    wildcardDirectories: Object.entries(expected.wildcardDirectories!).map(([fileName, flags]) => ({
      fileName,
      recursive: flags === ts.WatchDirectoryFlags.Recursive,
    })),
    diagnostics: [],
  });
});
