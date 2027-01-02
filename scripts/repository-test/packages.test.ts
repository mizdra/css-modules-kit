import { existsSync } from 'node:fs';
import { listFiles as listExtensionFiles, PackageManager } from '@vscode/vsce';
import ts from 'typescript';
import { describe, expect, test } from 'vite-plus/test';
import { listFiles, readJSON, readText, resolvePath } from './util.js';

type ExportTarget = string | { [condition: string]: ExportTarget };

interface Manifest {
  name: string;
  private: boolean;
  publishConfig?: object;
  files?: string[];
  exports?: Record<string, ExportTarget>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  contributes?: { typescriptServerPlugins: { enableForWorkspaceTypeScriptVersions?: boolean }[] };
}

interface TsConfig {
  references?: { path: string }[];
}

const packages = listFiles('packages/*/package.json').map((path) => ({
  dir: path.replace('/package.json', ''),
  manifest: readJSON<Manifest>(path),
}));

function findDependencies({ dependencies, devDependencies, peerDependencies }: Manifest): Record<string, string> {
  return { ...dependencies, ...devDependencies, ...peerDependencies };
}

/** `require()` needs the `default` condition, because `import` does not match it. */
function hasDefaultCondition(target: ExportTarget): boolean {
  return typeof target === 'string' || ('default' in target && Object.values(target).every(hasDefaultCondition));
}

describe.each(packages)('$dir', ({ dir, manifest }) => {
  test('is private only when `publishConfig` is not specified', () => {
    expect(manifest.private).toBe(manifest.publishConfig === undefined);
  });
  test('depends on the other packages with `workspace:*`', () => {
    const dependencies = findDependencies(manifest);
    for (const { manifest: other } of packages) {
      expect(dependencies[other.name] ?? 'workspace:*', other.name).toBe('workspace:*');
    }
  });
  test('references the tsconfig of the other packages that it depends on', () => {
    const { references = [] } = readJSON<TsConfig>(`${dir}/tsconfig.build.json`);
    const dependencies = findDependencies(manifest);
    expect(references.map(({ path }) => resolvePath(dir, path)).toSorted()).toStrictEqual(
      packages
        .filter(({ manifest: other }) => other.name in dependencies)
        .map((other) => resolvePath(other.dir, 'tsconfig.build.json'))
        .toSorted(),
    );
  });
  test('publishes the files that package.json refers to', () => {
    const paths = Array.from(
      JSON.stringify(manifest).matchAll(/"(?:\.\/)?([\w./-]+\.[cm]?[jt]s)"/gu),
      ([, path]) => path!,
    );
    expect(paths).not.toHaveLength(0);
    // `dist` may contain the files built from removed sources. `tsc` does not delete them, and CI caches `dist`.
    const sources = paths.map((path) => path.replace(/^dist\/(.+?)(?:\.d)?\.([cm]?)[jt]s$/u, 'src/$1.$2ts'));
    expect(sources.filter((path) => !existsSync(resolvePath(dir, path)))).toStrictEqual([]);
    const { files = [''] } = manifest;
    expect(paths.filter((path) => !files.some((file) => path.startsWith(file)))).toStrictEqual([]);
  });
  test('has the `default` condition in every entry of `exports`', () => {
    expect(Object.values(manifest.exports ?? {}).filter((target) => !hasDefaultCondition(target))).toStrictEqual([]);
  });
  test('fixes the minor version of the packages whose internal files are imported', () => {
    const source = listFiles(`${dir}/src`).map(readText).join('\n');
    for (const [, name] of source.matchAll(/ from '((?:@[\w-]+\/)?[\w-]+)\/lib\//gu)) {
      expect(manifest.dependencies?.[name!], name).toMatch(/^~/u);
    }
  });
});

// content-mapper is excluded because it requires a version of TypeScript that is under development.
const packagesOnTypeScript = packages.filter(
  ({ dir, manifest }) => manifest.peerDependencies?.['typescript'] && dir !== 'packages/content-mapper',
);
test.each(packagesOnTypeScript)(
  '$dir supports only the major versions of TypeScript up to the one used in the repository',
  ({ manifest }) => {
    const ranges = manifest.peerDependencies!['typescript']!.split(' || ');
    expect(ranges.filter((range) => !range.startsWith('^'))).toStrictEqual([]);
    expect(ranges.at(-1)).toMatch(new RegExp(String.raw`^\^${ts.version.split('.')[0]}\.`, 'u'));
  },
);

test('tsconfig.build.json references all packages', () => {
  const { references = [] } = readJSON<TsConfig>('tsconfig.build.json');
  expect(references.map(({ path }) => resolvePath(path)).toSorted()).toStrictEqual(
    packages.map(({ dir }) => resolvePath(dir, 'tsconfig.build.json')).toSorted(),
  );
});

describe('packages/vscode', () => {
  test('enables ts-plugin for the workspace version of TypeScript', () => {
    const { contributes } = readJSON<Manifest>('packages/vscode/package.json');
    expect(contributes?.typescriptServerPlugins).toStrictEqual([
      expect.objectContaining({ enableForWorkspaceTypeScriptVersions: true }),
    ]);
  });
  test('publishes only the files needed at runtime', async () => {
    const files = await listExtensionFiles({
      cwd: resolvePath('packages/vscode'),
      packageManager: PackageManager.None,
    });
    expect(files).toContain('package.json');
    const pattern = /^(?:(?:dist|image|schemas)\/.*|package\.json|LICENSE|README\.md|CHANGELOG\.md)$/u;
    expect(files.filter((file) => !pattern.test(file))).toStrictEqual([]);
  });
});
