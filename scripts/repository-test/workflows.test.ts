import { existsSync, globSync } from 'node:fs';
import { describe, expect, test } from 'vite-plus/test';
import { findInFiles, listFiles, readJSON, readText, resolvePath } from './util.js';

interface Manifest {
  scripts?: Record<string, string>;
}

const workflows = listFiles('.github/workflows/*.yml');

describe('commands in workflows and documents', () => {
  const files = [...workflows, ...listFiles('scripts/*.sh'), 'AGENTS.md', 'CONTRIBUTING.md'];
  test('`vp run` runs existing scripts', () => {
    const manifests = listFiles('package.json', 'packages/*/package.json').map((path) => readJSON<Manifest>(path));
    const scripts = manifests.flatMap((manifest) => Object.keys(manifest.scripts ?? {}));
    const commands = findInFiles(files, /\bvp run (?:(?:-F|--filter) [^\s-]\S* |-\S+ )*(\w[\w:-]*)/gu);
    expect(commands.filter(({ text }) => !scripts.includes(text))).toStrictEqual([]);
  });
  test('`vp exec` runs the binaries of the dependencies', () => {
    const binaries = findInFiles(files, /\bvp exec (\w[\w-]*)/gu);
    expect(binaries.filter(({ text }) => !existsSync(resolvePath('node_modules/.bin', text)))).toStrictEqual([]);
  });
  test.each(files)('%s does not run packages that are not installed', (path) => {
    const lines = readText(path).split('\n');
    expect(lines.filter((line) => /\b(?:npx|npm exec|dlx) [\w@-]/u.test(line))).toStrictEqual([]);
  });
});

describe('workflows', () => {
  test('use only the environment variables that they define', () => {
    const findNames = (pattern: RegExp) => findInFiles(workflows, pattern).map(({ path, text }) => `${path}: ${text}`);
    const definitions = findNames(/\b([A-Z][A-Z\d_]*)[:=]/gu);
    const variables = findNames(/(?:\$\{?|\benv\.)(?!GITHUB_|RUNNER_|(?:CI|HOME|PATH|PWD)\b)([A-Z][A-Z\d_]*)/gu);
    expect(variables.filter((variable) => !definitions.includes(variable))).toStrictEqual([]);
  });
  test('cache the files that the build creates', () => {
    const paths = findInFiles(workflows, /^\s+(packages\/.*)$/gmu);
    // `@actions/glob` does not support braces.
    expect(paths.filter(({ text }) => text.includes('{') || globSync(resolvePath(text)).length === 0)).toStrictEqual(
      [],
    );
  });
  test('package the VS Code extension in its directory', () => {
    // A comment before a step does not belong to the previous step.
    const steps = workflows.flatMap((path) =>
      readText(path)
        .replaceAll(/^ *#.*\n/gmu, '')
        .split(/^ {6}- /mu),
    );
    // `publish` also packages the extension unless a `.vsix` file is specified.
    const packagingSteps = steps.filter((step) => /\b(?:vsce package|(?:vsce|ovsx) publish(?!.*\.vsix))\b/u.test(step));
    expect(packagingSteps).not.toHaveLength(0);
    for (const step of packagingSteps) {
      expect(step).toContain('working-directory: packages/vscode\n');
      // `-w` changes the working directory to the root of the workspace.
      expect(step).not.toMatch(/ -w\b/u);
    }
  });
});
