import { type Diagnostic, parseCSSModule } from '@css-modules-kit/core';
import ts from 'typescript';
import { describe, expect, test } from 'vite-plus/test';
import { checkCSSModule } from './checker.js';
import { createResolver } from './resolver.js';
import { createIFF } from './test/fixture.js';

const cssFiles = [
  'src/a.css',
  'src/a.module.css',
  'root/b.module.css',
  'node_modules/package/a.css',
  'node_modules/package/a.module.css',
  'node_modules/package-with-exports/src/a.module.css',
];

const specifiers = [
  './a.css',
  './a.module.css',
  './b.module.css',
  '../root/b.module.css',
  './missing.css',
  './missing.module.css',
  'a.module.css',
  'src/a.module.css',
  '#/a.module.css',
  '#/missing.module.css',
  '@/a.css',
  '@/a.module.css',
  '@/missing.module.css',
  '~/a.module.css',
  'package/a.css',
  'package/a.module.css',
  'package/missing.module.css',
  'package-with-exports/a.module.css',
  'missing-package/a.module.css',
];

const compilerOptionsList = [
  {},
  { module: 'nodenext' },
  { module: 'esnext', moduleResolution: 'bundler' },
  { module: 'esnext', moduleResolution: 'bundler', customConditions: ['source'] },
  { paths: { '@/*': ['./missing/*', './src/*'], '~/*': ['./src/*'], 'https://example.com/*': ['./src/*'] } },
  { baseUrl: './src', ignoreDeprecations: '6.0' },
  { rootDirs: ['./src', './root'] },
];

describe.each(compilerOptionsList)('with %j', async (compilerOptions) => {
  const iff = await createIFF({
    'package.json': '{ "imports": { "#/*": "./src/*" } }',
    'node_modules/package-with-exports/package.json': '{ "exports": { "./*": { "source": "./src/*" } } }',
    // A type definition that was generated from a removed CSS module.
    'root/missing.module.css.d.ts': '',
    // TypeScript resolves the specifier of a `.js` file to the `.ts` file.
    ...Object.fromEntries(cssFiles.flatMap((path) => [path, path.replace(/\.css$/u, '.ts')]).map((path) => [path, ''])),
  });
  const tsconfig = ts.parseJsonConfigFileContent({ compilerOptions, files: ['src/a.ts'] }, ts.sys, iff.rootDir);
  const request = iff.join('src/request.module.css');
  const resolver = createResolver(tsconfig.options, undefined);

  function check(text: string): Diagnostic[] {
    const cssModule = parseCSSModule(text, {
      fileName: request,
      animation: true,
      dashedIdents: true,
      container: true,
      namedExports: false,
    });
    return checkCSSModule(cssModule, {
      getExportRecord: () => ({ allTokens: [] }),
      matchesPattern: () => false,
      resolver,
      getCSSModule: () => undefined,
    });
  }

  test.each(specifiers)('resolves %s in the same way as TypeScript or reports an error', (specifier) => {
    expect(tsconfig.errors).toStrictEqual([]);
    const { resolvedModule } = ts.resolveModuleName(
      specifier.replace(/\.css$/u, '.js'),
      request,
      // The temporary directory of macOS is a symbolic link.
      { ...tsconfig.options, preserveSymlinks: true },
      ts.sys,
    );
    const expected = resolvedModule?.resolvedFileName.replace(/\.ts$/u, '.css');
    expect(resolver(specifier, { request })).toBe(expected);
    const text = `@import "${specifier}"; @value a from "${specifier}"; .b { composes: c from "${specifier}"; }`;
    expect(check(text)).toHaveLength(expected === undefined ? 3 : 0);
  });

  test('neither resolves a URL nor reports an error', () => {
    const specifier = 'https://example.com/a.module.css';
    expect(resolver(specifier, { request })).toBe(undefined);
    expect(check(`@import "${specifier}"; @value a from "${specifier}";`)).toStrictEqual([]);
  });
});
