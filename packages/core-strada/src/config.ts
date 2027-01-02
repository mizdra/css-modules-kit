import type { Diagnostic, DiagnosticWithLocation } from '@css-modules-kit/core';
import ts from 'typescript';
import { TsConfigFileNotFoundError } from './error.js';
import { basename, dirname, relative, resolve } from './path.js';

// https://github.com/microsoft/TypeScript/blob/caf1aee269d1660b4d2a8b555c2d602c97cb28d7/src/compiler/commandLineParser.ts#L3006
const DEFAULT_INCLUDE_SPEC = '**/*';

/**
 * The config used by css-modules-kit.
 * This is normalized. Paths are resolved from relative to absolute, and default values are set for missing options.
 */
export interface CMKConfig {
  includes: string[];
  excludes: string[];
  enabled: boolean;
  dtsOutDir: string;
  arbitraryExtensions: boolean;
  namedExports: boolean;
  prioritizeNamedImports: boolean;
  animation: boolean;
  dashedIdents: boolean;
  container: boolean;
  /**
   * A root directory to resolve relative path entries in the config file to.
   * This is an absolute path.
   *
   * This is also used to determine the output directory of the d.ts file.
   * For example, let’s say you have some input files:
   * ```
   * /app
   * ├── tsconfig.json
   * ├── src
   * │   ├── a.module.css
   * │   ├── b.module.css
   * │   ├── sub
   * │   │   ├── c.module.css
   * ```
   *
   * If you set `basePath` to `/app/src`, the output files will be:
   * ```
   * /app
   * ├── dist
   * │   ├── a.module.css.d.ts
   * │   ├── b.module.css.d.ts
   * │   ├── sub
   * │   │   ├── c.module.css.d.ts
   * ```
   *
   * If you set `basePath` to `/app`, the output files will be:
   * ```
   * /app
   * ├── dist
   * │   ├── src
   * │   │   ├── a.module.css.d.ts
   * │   │   ├── b.module.css.d.ts
   * │   │   ├── sub
   * │   │   │   ├── c.module.css.d.ts
   * ```
   */
  basePath: string;
  configFileName: string;
  compilerOptions: ts.CompilerOptions;
  /** The directories to watch when watch mode is enabled. */
  wildcardDirectories: { fileName: string; recursive: boolean }[];
  /** The diagnostics that occurred while reading the config file. */
  diagnostics: Diagnostic[];
}

/**
 * The config loaded from `ts.ParsedCommandLine['raw']`.
 * This is unnormalized. Paths are relative from the entry tsconfig file (basePath), and some options may be omitted.
 */
interface UnnormalizedRawConfig {
  includes?: string[];
  excludes?: string[];
  enabled?: boolean;
  dtsOutDir?: string;
  arbitraryExtensions?: boolean;
  namedExports?: boolean;
  prioritizeNamedImports?: boolean;
  animation?: boolean;
  dashedIdents?: boolean;
  container?: boolean;
}

/**
 * The validated data of `ts.ParsedCommandLine['raw']`.
 */
interface ParsedRawData {
  config: UnnormalizedRawConfig;
  diagnostics: DiagnosticWithLocation[];
}

function findTsConfigFile(project: string): string | undefined {
  const [directory, fileName] = ts.sys.directoryExists(project)
    ? [project, 'tsconfig.json']
    : [dirname(project), basename(project)];
  // oxlint-disable-next-line no-restricted-properties -- `cmk` without `--project` searches the parent directories, as `tsc` does.
  const configFile = ts.findConfigFile(directory, ts.sys.fileExists.bind(ts.sys), fileName);
  if (!configFile) return undefined;
  return resolve(configFile);
}

function findRootObject(tsConfigSourceFile: ts.TsConfigSourceFile): ts.Expression | undefined {
  const root = tsConfigSourceFile.statements[0]?.expression;
  // If tsconfig has an extra closing brace, the root is parsed as an array. TypeScript reads the first object in it.
  if (root && ts.isArrayLiteralExpression(root)) return root.elements.find(ts.isObjectLiteralExpression);
  return root;
}

function findPropertyValue(node: ts.Expression | undefined, name: string): ts.Expression | undefined {
  if (!node || !ts.isObjectLiteralExpression(node)) return undefined;
  return node.properties
    .filter((property) => ts.isPropertyAssignment(property))
    .findLast(({ name: key }) => (ts.isStringLiteral(key) || ts.isIdentifier(key)) && key.text === name)?.initializer;
}

function createOptionTypeDiagnostic(
  tsConfigSourceFile: ts.TsConfigSourceFile,
  optionName: string,
  expectedType: 'boolean' | 'string',
): DiagnosticWithLocation {
  const cmkOptions = findPropertyValue(findRootObject(tsConfigSourceFile), 'cmkOptions');
  const value = findPropertyValue(cmkOptions, optionName);
  // `raw` may contain options that `findPropertyValue` cannot find, such as `["enabled"]: 1`.
  // For those, the diagnostic points to the start of the file.
  const start = value?.getStart(tsConfigSourceFile) ?? 0;
  const end = value?.getEnd() ?? 0;
  const { line, character } = tsConfigSourceFile.getLineAndCharacterOfPosition(start);
  return {
    file: { fileName: tsConfigSourceFile.fileName, text: tsConfigSourceFile.text },
    start: { line: line + 1, column: character + 1 },
    length: end - start,
    category: 'error',
    text: `\`${optionName}\` must be a ${expectedType}.`,
  };
}

function parseRawData(raw: unknown, tsConfigSourceFile: ts.TsConfigSourceFile, basePath: string): ParsedRawData {
  const result: ParsedRawData = {
    config: {},
    diagnostics: [],
  };
  if (typeof raw !== 'object' || raw === null) return result;

  // `tsConfigSourceFile.configFileSpecs` contains `includes` and `excludes`. However, it is an internal API.
  // So we collect `includes` and `excludes` from `parsedCommandLine.raw` without the internal API.

  if ('include' in raw) {
    if (Array.isArray(raw.include)) {
      const includes = raw.include.filter((i) => typeof i === 'string');
      result.config.includes = includes;
    }
    // MEMO: The errors for this option are reported by `tsc` or `tsserver`, so we don't need to report.
  }
  if ('exclude' in raw) {
    if (Array.isArray(raw.exclude)) {
      const excludes = raw.exclude.filter((e) => typeof e === 'string');
      result.config.excludes = excludes;
    }
    // MEMO: The errors for this option are reported by `tsc` or `tsserver`, so we don't need to report.
  }
  if ('cmkOptions' in raw && typeof raw.cmkOptions === 'object' && raw.cmkOptions !== null) {
    if ('enabled' in raw.cmkOptions) {
      if (typeof raw.cmkOptions.enabled === 'boolean') {
        result.config.enabled = raw.cmkOptions.enabled;
      } else {
        result.diagnostics.push(createOptionTypeDiagnostic(tsConfigSourceFile, 'enabled', 'boolean'));
      }
    }
    if ('dtsOutDir' in raw.cmkOptions) {
      if (typeof raw.cmkOptions.dtsOutDir === 'string') {
        result.config.dtsOutDir = startsWithConfigDirTemplate(raw.cmkOptions.dtsOutDir)
          ? raw.cmkOptions.dtsOutDir
          : relative(basePath, resolve(dirname(tsConfigSourceFile.fileName), raw.cmkOptions.dtsOutDir));
      } else {
        result.diagnostics.push(createOptionTypeDiagnostic(tsConfigSourceFile, 'dtsOutDir', 'string'));
      }
    }
    if ('arbitraryExtensions' in raw.cmkOptions) {
      if (typeof raw.cmkOptions.arbitraryExtensions === 'boolean') {
        result.config.arbitraryExtensions = raw.cmkOptions.arbitraryExtensions;
      } else {
        result.diagnostics.push(createOptionTypeDiagnostic(tsConfigSourceFile, 'arbitraryExtensions', 'boolean'));
      }
    }
    if ('animation' in raw.cmkOptions) {
      if (typeof raw.cmkOptions.animation === 'boolean') {
        result.config.animation = raw.cmkOptions.animation;
      } else {
        result.diagnostics.push(createOptionTypeDiagnostic(tsConfigSourceFile, 'animation', 'boolean'));
      }
    }
    if ('dashedIdents' in raw.cmkOptions) {
      if (typeof raw.cmkOptions.dashedIdents === 'boolean') {
        result.config.dashedIdents = raw.cmkOptions.dashedIdents;
      } else {
        result.diagnostics.push(createOptionTypeDiagnostic(tsConfigSourceFile, 'dashedIdents', 'boolean'));
      }
    }
    if ('container' in raw.cmkOptions) {
      if (typeof raw.cmkOptions.container === 'boolean') {
        result.config.container = raw.cmkOptions.container;
      } else {
        result.diagnostics.push(createOptionTypeDiagnostic(tsConfigSourceFile, 'container', 'boolean'));
      }
    }
    if ('namedExports' in raw.cmkOptions) {
      if (typeof raw.cmkOptions.namedExports === 'boolean') {
        result.config.namedExports = raw.cmkOptions.namedExports;
      } else {
        result.diagnostics.push(createOptionTypeDiagnostic(tsConfigSourceFile, 'namedExports', 'boolean'));
      }
    }
    if ('prioritizeNamedImports' in raw.cmkOptions) {
      if (typeof raw.cmkOptions.prioritizeNamedImports === 'boolean') {
        result.config.prioritizeNamedImports = raw.cmkOptions.prioritizeNamedImports;
      } else {
        result.diagnostics.push(createOptionTypeDiagnostic(tsConfigSourceFile, 'prioritizeNamedImports', 'boolean'));
      }
    }
  }
  return result;
}

/** Resolves an entry of `extends` to the path of the tsconfig file, in the same way as TypeScript. */
function resolveExtendsEntry(entry: string, fileName: string): string | undefined {
  // `include` is set to an empty array to skip searching for files, because they are not needed here.
  const tsConfigSourceFile = ts.readJsonConfigFile(fileName, () => JSON.stringify({ extends: entry, include: [] }));
  ts.parseJsonSourceFileConfigFileContent(tsConfigSourceFile, ts.sys, dirname(fileName), undefined, fileName);
  return tsConfigSourceFile.extendedSourceFiles?.[0];
}

function resolveExtends(raw: unknown, fileName: string): string[] {
  if (typeof raw !== 'object' || raw === null || !('extends' in raw)) return [];
  const entries: unknown[] = Array.isArray(raw.extends) ? raw.extends : [raw.extends];
  return entries
    .filter((entry) => typeof entry === 'string')
    .map((entry) => resolveExtendsEntry(entry, fileName))
    .filter((extendedFileName) => extendedFileName !== undefined);
}

function parseTsConfigFile(fileName: string, basePath: string) {
  const tsConfigSourceFile = ts.readJsonConfigFile(fileName, ts.sys.readFile.bind(ts.sys));
  // MEMO: `tsConfigSourceFile.parseDiagnostics` (Internal API) contains a syntax error for `tsconfig.json`.
  // However, it is ignored so that ts-plugin will work even if `tsconfig.json` is somewhat broken.
  // Also, this error is reported to the user by `tsc` or `tsserver`.
  // We discard it since there is no need to report it from css-modules-kit.

  const parsedCommandLine = ts.parseJsonSourceFileConfigFileContent(
    tsConfigSourceFile,
    ts.sys,
    dirname(fileName),
    undefined,
    fileName,
    undefined,
    [
      {
        extension: 'css',
        isMixedContent: false,
        scriptKind: ts.ScriptKind.Deferred,
      },
    ],
  );
  // Read options from `parsedCommandLine.raw`
  const parsedRawData = parseRawData(parsedCommandLine.raw, tsConfigSourceFile, basePath);

  return {
    extendedFileNames: resolveExtends(parsedCommandLine.raw, fileName),
    compilerOptions: parsedCommandLine.options,
    wildcardDirectories: Object.entries(parsedCommandLine.wildcardDirectories ?? {}).map(([fileName, flags]) => ({
      fileName,
      recursive: (flags & ts.WatchDirectoryFlags.Recursive) !== 0,
    })),
    ...parsedRawData,
  };
}

/**
 * Parses the tsconfig file, and merges the options and diagnostics of the files specified in `extends`.
 *
 * MEMO: `extendedSourceFiles` of the entry tsconfig also lists all the inherited files. However, the precedence
 * cannot be determined from it, because it is flattened and has no duplicates.
 *
 * @param resolutionStack The files on the path from the entry tsconfig to `fileName`. This is used to ignore circular `extends`.
 */
function parseTsConfigFileWithExtends(
  fileName: string,
  basePath: string,
  resolutionStack: string[] = [],
): ReturnType<typeof parseTsConfigFile> {
  const parsedTsConfig = parseTsConfigFile(fileName, basePath);
  const nextResolutionStack = [...resolutionStack, fileName];
  const bases = parsedTsConfig.extendedFileNames
    .filter(
      (extendedFileName) => ts.sys.fileExists(extendedFileName) && !nextResolutionStack.includes(extendedFileName),
    )
    .map((extendedFileName) => parseTsConfigFileWithExtends(extendedFileName, basePath, nextResolutionStack));
  return {
    ...parsedTsConfig,
    config: [...bases, parsedTsConfig].reduce<UnnormalizedRawConfig>(
      (merged, { config }) => ({ ...merged, ...config }),
      {},
    ),
    diagnostics: [...bases.flatMap((base) => base.diagnostics), ...parsedTsConfig.diagnostics],
  };
}

function uniqueDiagnostics(diagnostics: DiagnosticWithLocation[]): DiagnosticWithLocation[] {
  const map = new Map(
    diagnostics.map((diagnostic) => {
      const { file, start, text } = diagnostic;
      return [JSON.stringify([file.fileName, start.line, start.column, text]), diagnostic];
    }),
  );
  return [...map.values()];
}

const configDirTemplate = /^\$\{configDir\}/iu;
// https://github.com/microsoft/TypeScript/blob/7b8cb3bdf82f400642b73173f941335775d6f730/src/compiler/commandLineParser.ts#L3300
function startsWithConfigDirTemplate(path: string) {
  return configDirTemplate.test(path);
}

// https://github.com/microsoft/TypeScript/blob/55423abe4d029017f19b6e4c32097591994836b4/src/compiler/commandLineParser.ts#L3299-L3328
function getSubstitutedPath(path: string, basePath: string) {
  return resolve(basePath, path.replace(configDirTemplate, './'));
}

/**
 * Reads the `tsconfig.json` file and returns the normalized config.
 * Even if the `tsconfig.json` file contains syntax or semantic errors,
 * this function attempts to parse as much as possible and still returns a valid config.
 *
 * @param project The absolute path to the project directory or the path to `tsconfig.json`.
 * @throws {TsConfigFileNotFoundError}
 */
export function readConfigFile(project: string): CMKConfig {
  const configFileName = findTsConfigFile(project);
  if (!configFileName) throw new TsConfigFileNotFoundError();

  const basePath = dirname(configFileName);

  // The options read from `parsedCommandLine.raw` do not inherit values from the file specified in `extends`.
  // So here we read the options from those files as well.
  const { config, compilerOptions, wildcardDirectories, diagnostics } = parseTsConfigFileWithExtends(
    configFileName,
    basePath,
  );

  return {
    // If `include` is not specified, fallback to the default include spec。
    // ref: https://github.com/microsoft/TypeScript/blob/caf1aee269d1660b4d2a8b555c2d602c97cb28d7/src/compiler/commandLineParser.ts#L3102
    includes: (config.includes ?? [DEFAULT_INCLUDE_SPEC]).map((path) => getSubstitutedPath(path, basePath)),
    // If `exclude` is not specified, TypeScript excludes its output directories.
    excludes: (
      config.excludes ?? [compilerOptions.outDir, compilerOptions.declarationDir].filter((path) => path !== undefined)
    ).map((path) => getSubstitutedPath(path, basePath)),
    dtsOutDir: getSubstitutedPath(config.dtsOutDir ?? 'generated', basePath),
    arbitraryExtensions: config.arbitraryExtensions ?? false,
    namedExports: config.namedExports ?? false,
    prioritizeNamedImports: config.prioritizeNamedImports ?? false,
    animation: config.animation ?? true,
    dashedIdents: config.dashedIdents ?? false,
    container: config.container ?? false,
    enabled: config.enabled ?? false,
    basePath,
    configFileName,
    compilerOptions,
    wildcardDirectories,
    diagnostics: uniqueDiagnostics(diagnostics),
  };
}
