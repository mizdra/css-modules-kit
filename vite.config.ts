// oxlint-disable-next-line no-restricted-imports
import { resolve } from 'node:path';
import mizdraOxfmtConfig from '@mizdra/oxfmt-config';
import mizdraOxlintConfig from '@mizdra/oxlint-config';
import { defineConfig } from 'vite-plus';
import {
  restrictedSyntaxInParser,
  restrictedSyntaxInSource,
  restrictedSyntaxInViteConfig,
} from './scripts/oxlint-plugin/restricted-syntax.js';

const restrictedImports = {
  paths: [
    {
      name: 'buffer',
      message: 'Use Uint8Array instead.',
    },
    {
      name: 'node:buffer',
      message: 'Use Uint8Array instead.',
    },
    {
      name: 'node:timers/promises',
      message: 'Wait for a condition. A fixed time may not be enough on slow CI runners.',
    },
  ],
  patterns: [
    {
      group: ['**/src', '!**/../src'],
      message: 'Do not import internal modules directly.',
    },
  ],
};
const restrictedNodePath = {
  name: 'node:path',
  message: 'Use original path package instead.',
};
const restrictedGlobals = [
  {
    name: 'Buffer',
    message: 'Use Uint8Array instead.',
  },
];

export default defineConfig({
  staged: {
    '*': 'vp check --fix',
  },
  lint: {
    extends: [mizdraOxlintConfig.base, mizdraOxlintConfig.typescript, mizdraOxlintConfig.node],
    ignorePatterns: ['examples', 'crates', 'packages/vscode/vscode-test/fixtures'],
    jsPlugins: ['./scripts/oxlint-plugin/index.ts'],
    rules: {
      'no-restricted-globals': ['error', ...restrictedGlobals],
      'no-restricted-imports': [
        'error',
        { ...restrictedImports, paths: [...restrictedImports.paths, restrictedNodePath] },
      ],
    },
    overrides: [
      {
        files: ['vite.config.ts'],
        rules: { 'css-modules-kit/no-restricted-syntax': ['error', ...restrictedSyntaxInViteConfig] },
      },
      {
        files: ['packages/*/src/**'],
        excludeFiles: ['**/*.test.ts', '**/src/test/**'],
        rules: {
          'typescript/no-unsafe-argument': 'error',
          'typescript/no-unsafe-assignment': 'error',
          'typescript/no-unsafe-call': 'error',
          'typescript/no-unsafe-member-access': 'error',
          'typescript/no-unsafe-return': 'error',
          'typescript/restrict-template-expressions': ['error', { allowNullish: false, allowAny: false }],
          'no-restricted-properties': [
            'error',
            { object: 'process', property: 'cwd', message: 'Resolve paths from the project directory.' },
            {
              object: 'ts',
              property: 'findConfigFile',
              message: 'It also searches the parent directories. Use `ts.sys.fileExists`.',
            },
            { object: 'SpanMapFeature', property: 'All', message: 'List the features to enable.' },
          ],
          'css-modules-kit/no-restricted-syntax': ['error', ...restrictedSyntaxInSource],
        },
      },
      {
        files: ['packages/core/src/parser/**'],
        excludeFiles: ['**/*.test.ts'],
        rules: {
          'css-modules-kit/no-restricted-syntax': ['error', ...restrictedSyntaxInSource, ...restrictedSyntaxInParser],
        },
      },
      {
        files: ['packages/stylelint-plugin/**', 'packages/eslint-plugin/**', 'packages/content-mapper/**'],
        rules: {
          'no-restricted-imports': ['error', restrictedImports],
        },
      },
      {
        files: ['packages/core/src/**'],
        rules: {
          'no-restricted-imports': [
            'error',
            {
              ...restrictedImports,
              paths: [
                ...restrictedImports.paths,
                { name: 'typescript', message: 'Put the code that needs the TypeScript API in core-strada.' },
              ],
            },
          ],
        },
      },
      {
        files: ['**/*.test.ts', '**/e2e-test/**', '**/vscode-test/**', '**/src/test/**'],
        rules: {
          'no-await-in-loop': 'off',
          'no-restricted-globals': [
            'error',
            ...restrictedGlobals,
            {
              name: 'setTimeout',
              message:
                'Wait for a condition, e.g. with `vi.waitFor`. A fixed time may not be enough on slow CI runners.',
            },
          ],
        },
      },
      {
        files: ['packages/*/e2e-test/**'],
        excludeFiles: ['packages/content-mapper/**'],
        rules: {
          'no-restricted-imports': [
            'error',
            {
              paths: [...restrictedImports.paths, restrictedNodePath],
              patterns: [
                {
                  group: ['**/src/**', '!**/src/test/**'],
                  allowTypeImports: true,
                  message: 'Run the built files. Vitest does not load modules in the same way as Node.js.',
                },
              ],
            },
          ],
        },
      },
    ],
    options: { typeAware: true, typeCheck: true },
  },
  fmt: {
    ...mizdraOxfmtConfig,
    ignorePatterns: ['examples/*/generated', 'examples/*/src', 'packages/vscode/vscode-test/fixtures'],
  },
  test: {
    // On GitHub Actions, the Windows runner is slow and tests may fail with the default timeout.
    // Therefore, we set the timeout to 10 seconds.
    testTimeout: 10_000,
    watch: false,
    server: {
      deps: {
        // By default, Vitest includes node_modules in `server.deps.external`, but Vitest built
        // into Vite+ has a bug where it does not include node_modules in `server.deps.external`.
        // Therefore, we explicitly include node_modules in `server.deps.external`.
        external: [/\/node_modules\//u],
      },
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['packages/*/src/**/*.test.ts'],
        },
        resolve: {
          alias: {
            '@css-modules-kit/core': resolve('packages/core/src/index.ts'),
            '@css-modules-kit/core-strada': resolve('packages/core-strada/src/index.ts'),
            ...(process.env['STYLELINT_VERSION'] ? { stylelint: `stylelint-${process.env['STYLELINT_VERSION']}` } : {}),
          },
        },
      },
      {
        extends: true,
        test: {
          name: 'repository',
          include: ['scripts/**/*.test.ts'],
          globalSetup: ['./scripts/vitest-e2e-test-setup.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'e2e',
          include: ['packages/*/e2e-test/**/*.test.ts'],
          globalSetup: ['./scripts/vitest-e2e-test-setup.ts'],
        },
      },
    ],
  },
});
