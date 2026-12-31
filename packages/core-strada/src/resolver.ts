import { isURLSpecifier } from '@css-modules-kit/core';
import type { CompilerOptions } from 'typescript';
import ts from 'typescript';
import type { Resolver, ResolverOptions } from './type.js';

/** `.d.css.ts` and `.css.d.ts` are the type definitions of a CSS file. */
function convertTypeDefinitionToCSSFile(fileName: string): string {
  return fileName.replace(/\.(?:d\.css|css\.d)\.ts$/u, '.css');
}

export function createResolver(
  compilerOptions: CompilerOptions,
  moduleResolutionCache: ts.ModuleResolutionCache | undefined,
): Resolver {
  return (specifier: string, options: ResolverOptions) => {
    if (isURLSpecifier(specifier)) return undefined;
    const host: ts.ModuleResolutionHost = {
      ...ts.sys,
      // Look for the CSS file instead of its type definition.
      // The type definition may not be generated yet, or may remain after the CSS file is removed.
      fileExists: (fileName) => ts.sys.fileExists(convertTypeDefinitionToCSSFile(fileName)),
    };
    const { resolvedModule } = ts.resolveModuleName(
      specifier,
      options.request,
      compilerOptions,
      host,
      moduleResolutionCache,
    );
    return resolvedModule && convertTypeDefinitionToCSSFile(resolvedModule.resolvedFileName);
  };
}
