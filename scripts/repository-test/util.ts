import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
// oxlint-disable-next-line no-restricted-imports
import { resolve } from 'node:path';
import ts from 'typescript';

const rootDir = resolve(import.meta.dirname, '../..');

export function resolvePath(...paths: string[]): string {
  return resolve(rootDir, ...paths);
}

/**
 * Lists the files tracked by Git. The paths are relative to the root of the repository.
 * @throws When a glob matches no files.
 */
export function listFiles(...globs: string[]): string[] {
  const args = ['ls-files', '--error-unmatch', ...globs.map((glob) => `:(glob)${glob}`)];
  const files = execFileSync('git', args, { cwd: rootDir, encoding: 'utf8' }).trimEnd().split('\n');
  // Git lists a removed file until the change is staged.
  return files.filter((file) => existsSync(resolvePath(file)));
}

export function readText(path: string): string {
  // Git for Windows checks out text files with CRLF by default.
  return readFileSync(resolvePath(path), 'utf8').replaceAll('\r\n', '\n');
}

export interface Match {
  path: string;
  text: string;
}

/**
 * Finds the text that matches the first group of the pattern in the files.
 * @throws When the pattern matches nothing.
 */
export function findInFiles(paths: string[], pattern: RegExp): Match[] {
  const matches = paths.flatMap((path) =>
    Array.from(readText(path).matchAll(pattern), (match) => ({ path, text: match[1]! })),
  );
  if (matches.length === 0) throw new Error(`${pattern} matches nothing.`);
  return matches;
}

/** Reads JSON with comments and trailing commas. */
export function readJSON<T>(path: string): T {
  return ts.parseConfigFileTextToJson(path, readText(path)).config as T;
}
