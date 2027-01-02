import ts from 'typescript';
import { expect, test } from 'vite-plus/test';
import { listFiles, readJSON, readText, resolvePath } from './util.js';

interface Manifest {
  devDependencies: Record<string, string>;
}

test.each(listFiles('examples/*/*.config.js'))('%s uses the packages that the root package.json installs', (path) => {
  const packages = Array.from(readText(path).matchAll(/'(@[\w-]+\/[\w-]+)/gu), (match) => match[1]!);
  const { devDependencies } = readJSON<Manifest>('package.json');
  expect(Object.keys(devDependencies)).toStrictEqual(expect.arrayContaining(packages));
});

// `examples/7-content-mapper` is excluded because it uses the options of TypeScript 7.
const tsconfigs = listFiles('examples/*/tsconfig*.json').filter(
  (path) => !path.startsWith('examples/7-content-mapper/'),
);
test.each(tsconfigs)('%s has no errors in the options', (path) => {
  const host = { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => {} };
  const { options, errors } = ts.getParsedCommandLineOfConfigFile(resolvePath(path), {}, host)!;
  const program = ts.createProgram({ rootNames: [], options });
  const diagnostics = [...errors, ...program.getOptionsDiagnostics()];
  expect(diagnostics.map(({ messageText }) => ts.flattenDiagnosticMessageText(messageText, '\n'))).toStrictEqual([]);
});
