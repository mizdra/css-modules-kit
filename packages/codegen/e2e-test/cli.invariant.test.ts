import { execFile } from 'node:child_process';
import { platform } from 'node:process';
import { join } from '@css-modules-kit/core-strada';
import { expect, test } from 'vite-plus/test';
import { createIFF } from '../src/test/fixture.js';

const binPath = join(import.meta.dirname, '../bin/cmk.js');

const project = {
  'tsconfig.json': '{ "cmkOptions": { "enabled": true } }',
  'a.module.css': '.a_1 { color: red; }',
};

interface Example {
  name: string;
  args?: string[];
  /** The files of the project. `cmk` has not run yet in the project. */
  files?: Record<string, string>;
}

const successExamples: Example[] = [
  { name: 'without options' },
  { name: 'with --clean', args: ['--clean'] },
  { name: 'with --help', args: ['--help'] },
  { name: 'with --pretty', args: ['--pretty'] },
  { name: 'with --project', args: ['--project', 'tsconfig.json'] },
  { name: 'with --version', args: ['--version'] },
  { name: 'for a CSS syntax error', files: { ...project, 'a.module.css': '.a_1 {' } },
  {
    name: 'for a project whose `dtsOutDir` is the project directory',
    files: { ...project, 'tsconfig.json': '{ "cmkOptions": { "enabled": true, "dtsOutDir": "." } }' },
  },
];

const failureExamples: Example[] = [
  { name: 'an unknown option', args: ['--unknown'] },
  { name: 'an unknown argument', args: ['unknown'] },
  { name: 'an option without a value', args: ['--project'] },
  { name: 'a project that does not exist', args: ['--project', 'missing'] },
  { name: 'a directory without tsconfig.json', files: {} },
  { name: 'a project where `enabled` is `false`', files: { ...project, 'tsconfig.json': '{}' } },
  { name: 'a project without CSS modules', files: { 'tsconfig.json': project['tsconfig.json'] } },
  { name: 'a diagnostic', files: { ...project, 'a.module.css': '@import "./missing.css";' } },
  { name: 'an output directory that is a file', files: { ...project, generated: '' } },
];

async function cmk({ args = [], files = project }: Example): Promise<{ exitCode: unknown; stderr: string }> {
  const iff = await createIFF(files);
  // Run the file in the same way as npm. On Windows, npm creates a script that passes the file to Node.js.
  const [command, ...commandArgs] = platform === 'win32' ? ['node', binPath, ...args] : [binPath, ...args];
  return new Promise((resolve) => {
    execFile(command, commandArgs, { cwd: iff.rootDir }, (error, _stdout, stderr) => {
      // `code` is `null` if the process was killed by a signal.
      resolve({ exitCode: error ? (error.code ?? error.signal) : 0, stderr });
    });
  });
}

test.concurrent.each(successExamples)('exits successfully $name', async (example) => {
  expect(await cmk(example)).toStrictEqual({ exitCode: 0, stderr: '' });
});

test.concurrent.each(failureExamples)('prints an error without a stack trace for $name', async (example) => {
  const { exitCode, stderr } = await cmk(example);
  expect(exitCode).toBe(1);
  expect(stderr).toMatch(/error: /u);
  expect(stderr).not.toMatch(/^\s+at /mu);
});
