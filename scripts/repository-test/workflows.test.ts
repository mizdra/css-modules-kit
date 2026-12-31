import { existsSync, globSync } from 'node:fs';
import { describe, expect, test } from 'vite-plus/test';
import { findInFiles, listFiles, readJSON, readText, resolvePath } from './util.js';

interface Manifest {
  scripts: Record<string, string>;
}

const workflows = listFiles('.github/workflows/*.yml');

describe('commands in workflows and documents', () => {
  const files = [...workflows, ...listFiles('scripts/*.sh'), 'AGENTS.md', 'CONTRIBUTING.md'];
  test('`vp run` runs existing scripts', () => {
    const { scripts } = readJSON<Manifest>('package.json');
    const commands = findInFiles(files, /\bvp run (?:--filter \S+ )?([\w:-]+)/gu);
    expect(commands.filter(({ text }) => !(text in scripts))).toStrictEqual([]);
  });
  test('`vp exec` runs the binaries of the dependencies', () => {
    const binaries = findInFiles(files, /\bvp exec (\w[\w-]*)/gu);
    expect(binaries.filter(({ text }) => !existsSync(resolvePath('node_modules/.bin', text)))).toStrictEqual([]);
  });
  test.each(files)('%s does not run packages that are not installed', (path) => {
    expect(readText(path)).not.toMatch(/\b(?:npx|npm exec|dlx)\b/u);
  });
});

describe('workflows', () => {
  test('use only the environment variables that they define', () => {
    const variables = findInFiles(workflows, /(?:\$\{?|\benv\.)(?!GITHUB_|RUNNER_|HOME\b|PATH\b)([A-Z][A-Z\d_]*)/gu);
    const definitions = findInFiles(workflows, /\b([A-Z][A-Z\d_]*)[:=]/gu);
    expect(definitions).toStrictEqual(expect.arrayContaining(variables));
  });
  test('cache the files that the build creates', () => {
    const paths = findInFiles(workflows, /^\s+(packages\/.*)$/gmu);
    // `@actions/glob` does not support braces.
    expect(paths.filter(({ text }) => text.includes('{') || globSync(resolvePath(text)).length === 0)).toStrictEqual(
      [],
    );
  });
  test('package the VS Code extension in its directory', () => {
    const steps = workflows.flatMap((path) => readText(path).split(/^ {6}- /mu));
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
