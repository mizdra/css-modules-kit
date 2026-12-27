import dedent from 'dedent';
import ts from 'typescript';
import { describe, expect, test } from 'vite-plus/test';
import type { CMKConfig } from './config.js';
import { readConfigFile } from './config.js';
import { TsConfigFileNotFoundError } from './error.js';
import { createIFF } from './test/fixture.js';

describe('readConfigFile', () => {
  test('finds tsconfig.json in the directory given as the project', async () => {
    const iff = await createIFF({ 'tsconfig.json': '{}' });
    expect(readConfigFile(iff.rootDir).configFileName).toBe(iff.paths['tsconfig.json']);
  });
  test('reads the tsconfig file given as the project', async () => {
    const iff = await createIFF({
      'tsconfig.json': '{}',
      'tsconfig.src.json': '{}',
    });
    expect(readConfigFile(iff.paths['tsconfig.src.json']).configFileName).toBe(iff.paths['tsconfig.src.json']);
  });
  test('throws TsConfigFileNotFoundError when no tsconfig is found', async () => {
    const iff = await createIFF({});
    expect(() => readConfigFile(iff.join('unknown'))).toThrow(TsConfigFileNotFoundError);
  });
  test('returns the default options for an empty tsconfig', async () => {
    const iff = await createIFF({ 'tsconfig.json': '{}' });
    expect(readConfigFile(iff.rootDir)).toStrictEqual<CMKConfig>(
      expect.objectContaining({
        includes: [iff.join('**/*')],
        excludes: [],
        dtsOutDir: iff.join('generated'),
        arbitraryExtensions: false,
        namedExports: false,
        prioritizeNamedImports: false,
        animation: true,
        dashedIdents: false,
        container: false,
        enabled: false,
        compilerOptions: expect.any(Object),
        wildcardDirectories: [{ fileName: iff.rootDir, recursive: true }],
      }),
    );
  });
  test('reads the options specified in tsconfig', async () => {
    const iff = await createIFF({
      'tsconfig.json': dedent`
        {
          "include": ["src"],
          "exclude": ["src/test"],
          "compilerOptions": {
            "module": "esnext"
          },
          "cmkOptions": {
            "dtsOutDir": "generated/cmk",
            "arbitraryExtensions": true,
            "namedExports": true,
            "prioritizeNamedImports": true,
            "animation": false,
            "dashedIdents": true,
            "container": true,
            "enabled": true
          }
        }
      `,
    });
    expect(readConfigFile(iff.rootDir)).toStrictEqual(
      expect.objectContaining({
        includes: [iff.join('src')],
        excludes: [iff.join('src/test')],
        dtsOutDir: iff.join('generated/cmk'),
        arbitraryExtensions: true,
        namedExports: true,
        prioritizeNamedImports: true,
        animation: false,
        dashedIdents: true,
        container: true,
        enabled: true,
        compilerOptions: expect.objectContaining({
          module: ts.ModuleKind.ESNext,
        }),
        wildcardDirectories: [{ fileName: iff.join('src'), recursive: true }],
      }),
    );
  });
  describe('inheritance', () => {
    test('inherits options from the tsconfig specified in `extends`', async () => {
      const iff = await createIFF({
        'tsconfig.base.json': dedent`
          {
            "include": ["src"],
            "exclude": ["src/test"],
            "compilerOptions": {
              "module": "esnext"
            },
            "cmkOptions": {
              "dtsOutDir": "generated/cmk",
              "arbitraryExtensions": true,
              "namedExports": true,
              "prioritizeNamedImports": true,
              "animation": false,
              "dashedIdents": true,
              "container": true,
              "enabled": true
            }
          }
        `,
        'tsconfig.json': '{ "extends": "./tsconfig.base.json" }',
      });
      expect(readConfigFile(iff.rootDir)).toStrictEqual(
        expect.objectContaining({
          includes: [iff.join('src')],
          excludes: [iff.join('src/test')],
          dtsOutDir: iff.join('generated/cmk'),
          arbitraryExtensions: true,
          namedExports: true,
          prioritizeNamedImports: true,
          animation: false,
          dashedIdents: true,
          container: true,
          enabled: true,
          compilerOptions: expect.objectContaining({
            module: ts.ModuleKind.ESNext,
          }),
          wildcardDirectories: [{ fileName: iff.join('src'), recursive: true }],
        }),
      );
    });
    test('prefers the options of the extending tsconfig over the inherited ones', async () => {
      const iff = await createIFF({
        'tsconfig.base.json': dedent`
          {
            "include": ["src1"],
            "compilerOptions": {
              "module": "esnext"
            },
            "cmkOptions": { "dtsOutDir": "generated1" }
          }
        `,
        'tsconfig.json': dedent`
          {
            "extends": "./tsconfig.base.json",
            "include": ["src2"],
            "compilerOptions": {
              "module": "es2015"
            },
            "cmkOptions": { "dtsOutDir": "generated2" }
          }
        `,
      });
      expect(readConfigFile(iff.rootDir)).toStrictEqual(
        expect.objectContaining({
          includes: [iff.join('src2')],
          dtsOutDir: iff.join('generated2'),
          compilerOptions: expect.objectContaining({
            module: ts.ModuleKind.ES2015,
          }),
          wildcardDirectories: [{ fileName: iff.join('src2'), recursive: true }],
        }),
      );
    });
    test('inherits options through a chain of `extends`', async () => {
      const iff = await createIFF({
        'tsconfig.base1.json': dedent`
          {
            "include": ["src"],
            "compilerOptions": {
              "module": "esnext"
            },
            "cmkOptions": {
              "dtsOutDir": "generated/cmk"
            }
          }
        `,
        'tsconfig.base2.json': '{ "extends": "./tsconfig.base1.json" }',
        'tsconfig.json': '{ "extends": "./tsconfig.base2.json" }',
      });
      expect(readConfigFile(iff.rootDir)).toStrictEqual<CMKConfig>(
        expect.objectContaining({
          includes: [iff.join('src')],
          dtsOutDir: iff.join('generated/cmk'),
          compilerOptions: expect.objectContaining({
            module: ts.ModuleKind.ESNext,
          }),
          wildcardDirectories: [{ fileName: iff.join('src'), recursive: true }],
        }),
      );
    });
    test('prefers the nearer tsconfig in a chain of `extends`', async () => {
      const iff = await createIFF({
        'tsconfig.base1.json': dedent`
          {
            "cmkOptions": { "dtsOutDir": "generated1" }
          }
        `,
        'tsconfig.base2.json': dedent`
          {
            "extends": "./tsconfig.base1.json",
            "cmkOptions": { "dtsOutDir": "generated2" }
          }
        `,
        'tsconfig.json': dedent`
          {
            "extends": "./tsconfig.base2.json",
          }
        `,
      });
      expect(readConfigFile(iff.rootDir).dtsOutDir).toBe(iff.join('generated2'));
    });
    test('inherits options from a tsconfig in a package', async () => {
      const iff = await createIFF({
        'node_modules/some-pkg/tsconfig.json': dedent`
          {
            "cmkOptions": { "dtsOutDir": "\${configDir}/generated/cmk" }
          }
        `,
        'tsconfig.json': dedent`
          {
            "extends": "some-pkg/tsconfig.json"
          }
        `,
      });
      expect(readConfigFile(iff.rootDir).dtsOutDir).toBe(iff.join('generated/cmk'));
    });
    test('inherits options from every tsconfig in an `extends` array', async () => {
      const iff = await createIFF({
        'tsconfig.base1.json': dedent`
          {
            "cmkOptions": { "dtsOutDir": "generated/cmk" }
          }
        `,
        'tsconfig.base2.json': dedent`
          {
            "cmkOptions": { "arbitraryExtensions": true }
          }
        `,
        'tsconfig.json': dedent`
          {
            "extends": ["./tsconfig.base1.json", "./tsconfig.base2.json"]
          }
        `,
      });
      expect(readConfigFile(iff.rootDir)).toStrictEqual(
        expect.objectContaining({
          dtsOutDir: iff.join('generated/cmk'),
          arbitraryExtensions: true,
        }),
      );
    });
    test('prefers the later tsconfig in an `extends` array', async () => {
      const iff = await createIFF({
        'tsconfig.base1.json': dedent`
          {
            "compilerOptions": { "module": "esnext" },
            "cmkOptions": { "dtsOutDir": "generated1" }
          }
        `,
        'tsconfig.base2.json': dedent`
          {
            "compilerOptions": { "module": "es2015" },
            "cmkOptions": { "dtsOutDir": "generated2" }
          }
        `,
        'tsconfig.json': dedent`
          {
            "extends": ["./tsconfig.base1.json", "./tsconfig.base2.json"]
          }
        `,
      });
      expect(readConfigFile(iff.rootDir)).toStrictEqual(
        expect.objectContaining({
          dtsOutDir: iff.join('generated2'),
          compilerOptions: expect.objectContaining({
            module: ts.ModuleKind.ES2015,
          }),
        }),
      );
    });
    test('prefers the later tsconfig in an `extends` array even if an earlier one also extends it', async () => {
      const iff = await createIFF({
        'tsconfig.base1.json': dedent`
          {
            "extends": "./tsconfig.base2.json",
            "compilerOptions": { "module": "esnext" },
            "cmkOptions": { "dtsOutDir": "generated1" }
          }
        `,
        'tsconfig.base2.json': dedent`
          {
            "compilerOptions": { "module": "es2015" },
            "cmkOptions": { "dtsOutDir": "generated2" }
          }
        `,
        'tsconfig.json': dedent`
          {
            "extends": ["./tsconfig.base1.json", "./tsconfig.base2.json"]
          }
        `,
      });
      expect(readConfigFile(iff.rootDir)).toStrictEqual(
        expect.objectContaining({
          dtsOutDir: iff.join('generated2'),
          compilerOptions: expect.objectContaining({
            module: ts.ModuleKind.ES2015,
          }),
        }),
      );
    });
    test('ignores a circular `extends`', async () => {
      const iff = await createIFF({
        'tsconfig.base.json': dedent`
          {
            "extends": "./tsconfig.json",
            "cmkOptions": { "dtsOutDir": "generated/cmk" }
          }
        `,
        'tsconfig.json': '{ "extends": "./tsconfig.base.json" }',
      });
      expect(readConfigFile(iff.rootDir).dtsOutDir).toBe(iff.join('generated/cmk'));
    });
    test('skips an `extends` entry that points to a non-existent file', async () => {
      const iff = await createIFF({
        'tsconfig.base.json': dedent`
          {
            "extends": "./un-existing.json",
            "cmkOptions": { "dtsOutDir": "generated/cmk" }
          }
        `,
        'tsconfig.json': dedent`
          {
            "extends": ["./tsconfig.base.json", "./un-existing.json"],
            "cmkOptions": { "arbitraryExtensions": true }
          }
        `,
      });
      expect(readConfigFile(iff.rootDir)).toStrictEqual(
        expect.objectContaining({
          dtsOutDir: iff.join('generated/cmk'),
          arbitraryExtensions: true,
        }),
      );
    });
    test('skips a non-existent `extends` entry even if a parent directory has a file with the same name', async () => {
      const iff = await createIFF({
        'tsconfig.json': dedent`
          {
            "extends": "./un-existing/tsconfig.json",
            "cmkOptions": { "dtsOutDir": "generated/cmk" }
          }
        `,
      });
      expect(readConfigFile(iff.rootDir).dtsOutDir).toBe(iff.join('generated/cmk'));
    });
    test('resolves relative paths against the defining tsconfig directory', async () => {
      const iff = await createIFF({
        'tsconfig.base.json': dedent`
          {
            "include": ["src"],
            "exclude": ["dist"],
            "cmkOptions": {
              "dtsOutDir": "generated"
            }
          }
        `,
        'app/tsconfig.json': dedent`
          {
            "extends": "../tsconfig.base.json"
          }
        `,
      });
      const result = readConfigFile(iff.join('app'));
      expect(result.includes).toEqual([iff.join('src')]);
      expect(result.excludes).toEqual([iff.join('dist')]);
      expect(result.dtsOutDir).toBe(iff.join('generated'));
    });
  });
  describe('diagnostics', () => {
    test.each([
      'enabled',
      'arbitraryExtensions',
      'namedExports',
      'prioritizeNamedImports',
      'animation',
      'dashedIdents',
      'container',
    ])('reports an error if `%s` is not a boolean', async (option) => {
      const iff = await createIFF({
        'tsconfig.json': `{ "cmkOptions": { "${option}": 1 } }`,
      });
      expect(readConfigFile(iff.rootDir).diagnostics).toStrictEqual([
        expect.objectContaining({ category: 'error', text: `\`${option}\` must be a boolean.` }),
      ]);
    });
    test('reports an error if `dtsOutDir` is not a string', async () => {
      const iff = await createIFF({
        'tsconfig.json': dedent`
          {
            "cmkOptions": {
              "dtsOutDir": 123
            }
          }
        `,
      });
      expect(readConfigFile(iff.rootDir).diagnostics).toStrictEqual([
        {
          file: { fileName: iff.paths['tsconfig.json'], text: await iff.readFile('tsconfig.json') },
          start: { line: 3, column: 18 },
          length: 3,
          category: 'error',
          text: '`dtsOutDir` must be a string.',
        },
      ]);
    });
    test('reports the location of the last value if an option is duplicated', async () => {
      const iff = await createIFF({
        'tsconfig.json': dedent`
          {
            "cmkOptions": { "enabled": 1 },
            "cmkOptions": {
              "enabled": 1,
              "enabled": 1
            }
          }
        `,
      });
      expect(readConfigFile(iff.rootDir).diagnostics).toStrictEqual([
        expect.objectContaining({ start: { line: 5, column: 16 }, length: 1 }),
      ]);
    });
    test('reports the location of invalid options in a tsconfig with JSON syntax errors', async () => {
      const iff = await createIFF({
        'tsconfig.json': dedent`
          {
            "include": ["src"]
            //                ^ error: ',' is missing
            "cmkOptions": {
              "enabled": 1,
              "dtsOutDir":
              //          ^ error: value is missing
            }
          }
        `,
      });
      expect(readConfigFile(iff.rootDir).diagnostics).toStrictEqual([
        expect.objectContaining({ start: { line: 5, column: 16 }, length: 1, text: '`enabled` must be a boolean.' }),
        expect.objectContaining({ start: { line: 6, column: 17 }, length: 0, text: '`dtsOutDir` must be a string.' }),
      ]);
    });
    test('reports the location of an invalid option in a tsconfig with an extra closing brace', async () => {
      const iff = await createIFF({
        'tsconfig.json': dedent`
          {
            "cmkOptions": { "enabled": 1 }
          }
          }
        `,
      });
      expect(readConfigFile(iff.rootDir).diagnostics).toStrictEqual([
        expect.objectContaining({ start: { line: 2, column: 30 }, length: 1 }),
      ]);
    });
    // NOTE: The errors for `include` and `exclude` are reported by `tsc` or `tsserver`.
    test('drops non-string entries from `include` and `exclude` without reporting them', async () => {
      const iff = await createIFF({
        'tsconfig.json': dedent`
          {
            "include": ["src", 1],
            "exclude": ["src/test", 1]
          }
        `,
      });
      expect(readConfigFile(iff.rootDir)).toStrictEqual(
        expect.objectContaining({
          includes: [iff.join('src')],
          excludes: [iff.join('src/test')],
          diagnostics: [],
        }),
      );
    });
    test('reads the options of a tsconfig with JSON syntax errors without reporting them', async () => {
      const iff = await createIFF({
        'tsconfig.json': dedent`
          {
            "include": ["src"]
            //                ^ error: ',' is missing
            "cmkOptions": {
              "dtsOutDir": "generated/cmk"
              //                          ^ error: ',' is missing
              "arbitraryExtensions": true
            }
          }
        `,
      });
      expect(readConfigFile(iff.rootDir)).toStrictEqual(
        expect.objectContaining({
          includes: [iff.join('src')],
          dtsOutDir: iff.join('generated/cmk'),
          arbitraryExtensions: true,
          diagnostics: [],
        }),
      );
    });
    test('also reports the diagnostics of the extended tsconfig', async () => {
      const iff = await createIFF({
        'tsconfig.base.json': dedent`
          {
            "cmkOptions": { "dtsOutDir": 1 }
          }
        `,
        'tsconfig.json': dedent`
          {
            "extends": "./tsconfig.base.json",
            "cmkOptions": { "arbitraryExtensions": 1 }
          }
        `,
      });
      expect(readConfigFile(iff.rootDir)).toStrictEqual(
        expect.objectContaining({
          diagnostics: [
            expect.objectContaining({
              file: expect.objectContaining({ fileName: iff.paths['tsconfig.base.json'] }),
              text: '`dtsOutDir` must be a string.',
            }),
            expect.objectContaining({
              file: expect.objectContaining({ fileName: iff.paths['tsconfig.json'] }),
              text: '`arbitraryExtensions` must be a boolean.',
            }),
          ],
        }),
      );
    });
    test('reports the diagnostics of a tsconfig extended through multiple paths only once', async () => {
      const iff = await createIFF({
        'tsconfig.base1.json': '{ "extends": "./tsconfig.base2.json" }',
        'tsconfig.base2.json': '{ "cmkOptions": { "dtsOutDir": 1 } }',
        'tsconfig.json': '{ "extends": ["./tsconfig.base1.json", "./tsconfig.base2.json"] }',
      });
      expect(readConfigFile(iff.rootDir).diagnostics).toStrictEqual([
        expect.objectContaining({
          file: expect.objectContaining({ fileName: iff.paths['tsconfig.base2.json'] }),
          text: '`dtsOutDir` must be a string.',
        }),
      ]);
    });
    test('reports the same error at the same location in different tsconfigs separately', async () => {
      const iff = await createIFF({
        'tsconfig.base1.json': '{ "cmkOptions": { "dtsOutDir": 1 } }',
        'tsconfig.base2.json': '{ "cmkOptions": { "dtsOutDir": 1 } }',
        'tsconfig.json': '{ "extends": ["./tsconfig.base1.json", "./tsconfig.base2.json"] }',
      });
      expect(readConfigFile(iff.rootDir).diagnostics).toStrictEqual([
        expect.objectContaining({ file: expect.objectContaining({ fileName: iff.paths['tsconfig.base1.json'] }) }),
        expect.objectContaining({ file: expect.objectContaining({ fileName: iff.paths['tsconfig.base2.json'] }) }),
      ]);
    });
  });
  describe('wildcardDirectories', () => {
    test('marks the directory of an `include` pattern that ends with `/*` as non-recursive', async () => {
      const iff = await createIFF({
        'tsconfig.json': dedent`
          {
            "include": ["src1", "src2/**/*", "src3/*"]
          }
        `,
      });
      expect(readConfigFile(iff.rootDir).wildcardDirectories).toEqual([
        { fileName: iff.join('src1'), recursive: true },
        { fileName: iff.join('src2'), recursive: true },
        { fileName: iff.join('src3'), recursive: false },
      ]);
    });
  });
  describe('configDir template variable', () => {
    // oxlint-disable-next-line no-template-curly-in-string
    test('resolves ${configDir} in an extended tsconfig to the directory of the entry tsconfig', async () => {
      const iff = await createIFF({
        'tsconfig.base.json': dedent`
          {
            "include": ["\${configDir}/src"],
            "exclude": ["\${configDir}/dist"],
            "cmkOptions": {
              "dtsOutDir": "\${configDir}/generated"
            }
          }
        `,
        'app/tsconfig.json': dedent`
          {
            "extends": "../tsconfig.base.json",
          }
        `,
      });
      const result = readConfigFile(iff.join('app'));
      expect(result.includes).toEqual([iff.join('app/src')]);
      expect(result.excludes).toEqual([iff.join('app/dist')]);
      expect(result.dtsOutDir).toBe(iff.join('app/generated'));
    });
    // oxlint-disable-next-line no-template-curly-in-string
    test('does not replace ${configDir} if it is not at the start of the path', async () => {
      const iff = await createIFF({
        'tsconfig.json': dedent`
          {
            "include": ["./\${configDir}/src"]
          }
        `,
      });
      const result = readConfigFile(iff.rootDir);
      // oxlint-disable-next-line no-template-curly-in-string
      expect(result.includes).toEqual([iff.join('${configDir}/src')]);
    });
    // oxlint-disable-next-line no-template-curly-in-string
    test('replaces ${configDir} case-insensitively', async () => {
      const iff = await createIFF({
        'tsconfig.json': dedent`
          {
            "include": ["\${CONFIGDIR}/src"]
          }
        `,
      });
      const result = readConfigFile(iff.rootDir);
      expect(result.includes).toEqual([iff.join('src')]);
    });
  });
});
