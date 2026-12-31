import { defineConfig } from '@vscode/test-cli';

const baseConfig = {
  // CI sets `EXTENSION_PATH` to test the packaged extension.
  extensionDevelopmentPath: process.env.EXTENSION_PATH ?? 'packages/vscode',
  version: process.env.VSCODE_VERSION ?? 'stable',
  mocha: {
    timeout: 30_000,
    require: ['tsx/esm', './scripts/vscode-test-setup.ts'],
  },
  download: {
    timeout: 60_000,
  },
};

export default defineConfig([
  {
    ...baseConfig,
    label: 'open-css-file',
    files: 'packages/vscode/vscode-test/open-css-file.test.ts',
    workspaceFolder: 'packages/vscode/vscode-test/fixtures/basic',
  },
  {
    ...baseConfig,
    label: 'open-ts-file',
    files: 'packages/vscode/vscode-test/open-ts-file.test.ts',
    workspaceFolder: 'packages/vscode/vscode-test/fixtures/basic',
  },
  {
    ...baseConfig,
    label: 'request-forwarding-to-tsserver',
    files: [
      'packages/vscode/vscode-test/request-forwarding-to-tsserver.test.ts',
      'packages/vscode/vscode-test/language-features.invariant.test.ts',
    ],
    workspaceFolder: 'packages/vscode/vscode-test/fixtures/multiple-tsconfig',
  },
  {
    ...baseConfig,
    label: 'typescript-7',
    files: 'packages/vscode/vscode-test/typescript-7.test.ts',
    workspaceFolder: 'packages/vscode/vscode-test/fixtures/typescript-7',
    extensionDevelopmentPath: [
      baseConfig.extensionDevelopmentPath,
      'packages/vscode/vscode-test/fixtures/typescript-7/native-preview',
    ],
  },
]);
