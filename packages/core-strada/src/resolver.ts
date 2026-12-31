import { isURLSpecifier } from '@css-modules-kit/core';
import type { CompilerOptions } from 'typescript';
import ts from 'typescript';
import type { Resolver, ResolverOptions } from './type.js';

export function createResolver(
  compilerOptions: CompilerOptions,
  moduleResolutionCache: ts.ModuleResolutionCache | undefined,
): Resolver {
  return (specifier: string, options: ResolverOptions) => {
    if (isURLSpecifier(specifier)) return undefined;
    const host: ts.ModuleResolutionHost = {
      ...ts.sys,
      fileExists: (fileName) => {
        if (fileName.endsWith('.d.css.ts')) {
          return ts.sys.fileExists(fileName.replace(/\.d\.css\.ts$/u, '.css'));
        }
        // Ignore the other candidates, such as the type definitions that were generated from a removed CSS module.
        return fileName.endsWith('/package.json') && ts.sys.fileExists(fileName);
      },
    };
    const { resolvedModule } = ts.resolveModuleName(
      specifier,
      options.request,
      compilerOptions,
      host,
      moduleResolutionCache,
    );
    if (resolvedModule) {
      return resolvedModule.resolvedFileName.replace(/\.d\.css\.ts$/u, '.css');
    }
    return undefined;
  };
}
