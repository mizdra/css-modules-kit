import { existsSync, globSync } from 'node:fs';
import { describe, expect, test } from 'vite-plus/test';
import { findInFiles, listFiles, type Match, readJSON, readText, resolvePath } from './util.js';

interface LaunchConfig {
  configurations: { name: string; program?: string }[];
  compounds: { name: string; configurations: string[] }[];
}

const documents = listFiles('**/*.md').filter((path) => !/CHANGELOG\.md$|^\.changeset\//u.test(path));
const sources = listFiles('packages/*/src/**', 'packages/*/package.json', 'packages/vscode/schemas/*');

/** Collects the ids that GitHub gives to the headings. */
function collectHeadingIds(path: string): string[] {
  return Array.from(readText(path).matchAll(/^#+ (.*)$/gmu), ([, heading]) =>
    heading!
      .toLowerCase()
      .replaceAll(/[^\p{L}\p{N}_ -]/gu, '')
      .replaceAll(' ', '-'),
  );
}

function isExistingLink({ path, text }: Match): boolean {
  const [linkPath, id] = text.split('#');
  const target = linkPath ? resolvePath(path, '..', linkPath) : resolvePath(path);
  return existsSync(target) && (!id || !target.endsWith('.md') || collectHeadingIds(target).includes(id));
}

test('relative links in documents point to existing files and headings', () => {
  const links = findInFiles(documents, /\]\((?![a-z]+:)([^)\s]+)\)/gu);
  expect(links.filter((link) => !isExistingLink(link))).toStrictEqual([]);
});

test('URLs of this repository point to existing files and headings', () => {
  const pattern = /https:\/\/github\.com\/mizdra\/css-modules-kit\/(?:blob|tree)\/main\/([^\s"'`)]+)/gu;
  const links = findInFiles([...documents, ...sources], pattern);
  expect(links.filter(({ text }) => !isExistingLink({ path: 'README.md', text }))).toStrictEqual([]);
});

test('paths in documents for contributors exist', () => {
  // Excludes npm packages.
  const paths = findInFiles(
    ['AGENTS.md', 'CONTRIBUTING.md', 'docs/design.md', 'docs/glossary.md'],
    /(?<=^|[^`])`(?!@)([\w~.@*-]+\/[\w./@*-]*)`(?!`)/gmu,
  );
  expect(paths.filter(({ text }) => globSync(resolvePath(text)).length === 0)).toStrictEqual([]);
});

describe('.vscode/launch.json', () => {
  const { configurations, compounds } = readJSON<LaunchConfig>('.vscode/launch.json');
  const names = [...configurations, ...compounds].map(({ name }) => name);
  test('refers to existing files', () => {
    const paths = findInFiles(['.vscode/launch.json'], /\$\{workspaceFolder\}\/([^"*]+)/gu);
    expect(paths.filter(({ text }) => !existsSync(resolvePath(text)))).toStrictEqual([]);
  });
  test('specifies programs with absolute paths', () => {
    const programs = configurations.flatMap(({ program }) => program ?? []);
    expect(programs).toStrictEqual(programs.map(() => expect.stringMatching(/^\$\{workspaceFolder\}\//u)));
  });
  test('refers to existing configurations from compounds', () => {
    expect(names).toStrictEqual(expect.arrayContaining(compounds.flatMap((compound) => compound.configurations)));
  });
  test('has the configurations listed in CONTRIBUTING.md', () => {
    const [list] = findInFiles(['CONTRIBUTING.md'], /one of the following configurations\.\n\n((?:- .*\n)+)/gu);
    const patterns = Array.from(list!.text.matchAll(/^- `(.+?)`/gmu), ([, pattern]) => pattern!);
    const unknownPatterns = patterns.filter((pattern) => {
      const [prefix, suffix = prefix] = pattern.split('...');
      return !names.some((name) => name.startsWith(prefix!) && name.endsWith(suffix!));
    });
    expect(unknownPatterns).toStrictEqual([]);
  });
});
