import ts from 'typescript';
import { describe, expect, test } from 'vite-plus/test';
import { join } from './path.js';
import { createResolver } from './resolver.js';
import { createIFF } from './test/fixture.js';

type CompilerOptions = {
  moduleResolution?: 'bundler';
  moduleSuffixes?: string[];
  preserveSymlinks?: boolean;
  paths?: Record<string, string[]>;
  baseUrl?: string;
};

function normalizeCompilerOptions(compilerOptions: CompilerOptions, rootDir: string): ts.CompilerOptions {
  const config = ts.parseJsonConfigFileContent({ compilerOptions }, ts.sys, rootDir);
  return config.options;
}

describe('createResolver', async () => {
  const iff = await createIFF({
    'request.module.css': '',
    'a.module.css': '',
    'a.css': '',
    'dir/a.module.css': '',
    'paths1/a.module.css': '',
    'paths2/b.module.css': '',
    'node_modules/package/a.module.css': '',
    'node_modules/@scope/package/a.module.css': '',
    'node_modules/package-with-main/package.json': '{ "main": "index.js", "style": "index.css" }',
    'node_modules/package-with-main/index.js': '',
    'node_modules/package-with-main/index.css': '',
    'package.json': '{ "imports": { "#*": "./*" } }',
  });
  const request = iff.paths['request.module.css'];
  test('resolves a relative specifier', () => {
    const resolve = createResolver(normalizeCompilerOptions({}, iff.rootDir), undefined);
    expect(resolve('./a.module.css', { request })).toBe(iff.paths['a.module.css']);
    expect(resolve('./a.css', { request })).toBe(iff.paths['a.css']);
    expect(resolve('./dir/a.module.css', { request })).toBe(iff.paths['dir/a.module.css']);
  });
  test('returns undefined for a specifier whose file does not exist', () => {
    const resolve = createResolver(
      normalizeCompilerOptions({ paths: { '@/*': ['./paths1/*'] } }, iff.rootDir),
      undefined,
    );
    expect(resolve('./non-existent.module.css', { request })).toBe(undefined);
    expect(resolve('@/non-existent.module.css', { request })).toBe(undefined);
  });
  test('resolves a specifier with `paths`', () => {
    const resolve = createResolver(
      normalizeCompilerOptions({ paths: { '@/*': ['./paths1/*'] } }, iff.rootDir),
      undefined,
    );
    expect(resolve('@/a.module.css', { request })).toBe(iff.paths['paths1/a.module.css']);
  });
  test('tries the substitutions of `paths` in order', () => {
    const resolve = createResolver(
      normalizeCompilerOptions({ paths: { '@/*': ['./paths1/*', './paths2/*'] } }, iff.rootDir),
      undefined,
    );
    expect(resolve('@/a.module.css', { request })).toBe(iff.paths['paths1/a.module.css']);
    expect(resolve('@/b.module.css', { request })).toBe(iff.paths['paths2/b.module.css']);
  });
  test('resolves the substitutions of `paths` relative to `baseUrl`', () => {
    const resolve = createResolver(
      normalizeCompilerOptions(
        {
          paths: {
            '@/*': ['./*'],
          },
          baseUrl: join(iff.rootDir, 'dir'),
        },
        iff.rootDir,
      ),
      undefined,
    );
    expect(resolve('@/a.module.css', { request })).toBe(iff.paths['dir/a.module.css']);
  });
  test('resolves a specifier with the `imports` field of package.json', () => {
    const resolve = createResolver(
      normalizeCompilerOptions(
        {
          moduleResolution: 'bundler',
        },
        iff.rootDir,
      ),
      undefined,
    );
    expect(resolve('#a.module.css', { request })).toBe(iff.paths['a.module.css']);
    expect(resolve('#dir/a.module.css', { request })).toBe(iff.paths['dir/a.module.css']);
  });
  test('resolves a bare specifier relative to `baseUrl`', () => {
    const resolve = createResolver(
      normalizeCompilerOptions(
        {
          baseUrl: join(iff.rootDir, 'dir'),
        },
        iff.rootDir,
      ),
      undefined,
    );
    expect(resolve('a.module.css', { request })).toBe(iff.paths['dir/a.module.css']);
  });
  test('resolves a specifier of a file in a package', () => {
    const resolve = createResolver(normalizeCompilerOptions({}, iff.rootDir), undefined);
    expect(resolve('package/a.module.css', { request })).toBe(iff.paths['node_modules/package/a.module.css']);
    expect(resolve('@scope/package/a.module.css', { request })).toBe(
      iff.paths['node_modules/@scope/package/a.module.css'],
    );
  });
  test('resolves a specifier without `.css` if `moduleSuffixes` contains `.css`', () => {
    const resolve = createResolver(normalizeCompilerOptions({ moduleSuffixes: ['.css', ''] }, iff.rootDir), undefined);
    expect(resolve('./a.module', { request })).toBe(iff.paths['a.module.css']);
    expect(resolve('./a.module.css', { request })).toBe(iff.paths['a.module.css']);
    expect(resolve('./non-existent.module', { request })).toBe(undefined);
  });
  // Bundlers can resolve the specifier to the CSS file in the `style` field of package.json.
  test('resolves the specifier of a package to its entry point for TypeScript', () => {
    // The temporary directory of macOS is a symbolic link.
    const resolve = createResolver(normalizeCompilerOptions({ preserveSymlinks: true }, iff.rootDir), undefined);
    expect(resolve('package-with-main', { request })).toBe(iff.paths['node_modules/package-with-main/index.js']);
  });
  // NOTE: css-modules-kit does not support the `~` prefix of css-loader.
  test('returns undefined for a specifier with the `~` prefix', () => {
    const resolve = createResolver(normalizeCompilerOptions({}, iff.rootDir), undefined);
    expect(resolve('~package/a.module.css', { request })).toBe(undefined);
  });
  test('returns undefined for a URL specifier even if `paths` matches it', () => {
    const resolve = createResolver(
      normalizeCompilerOptions(
        {
          paths: {
            'https://paths.com/*': ['./paths1/*'],
          },
        },
        iff.rootDir,
      ),
      undefined,
    );
    expect(resolve('https://example.com/a.module.css', { request })).toBe(undefined);
    // Tests that the URL specifier is not resolved using import aliases such as paths.
    expect(resolve('https://paths.com/a.module.css', { request })).toBe(undefined);
    expect(resolve('unknown://example.com/a.module.css', { request })).toBe(undefined);
    expect(resolve(`data:,${encodeURIComponent('.a_1 { color: red; }')}`, { request })).toBe(undefined);
  });
});
