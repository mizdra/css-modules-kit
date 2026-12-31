import type { CSSModule } from '@css-modules-kit/core';
import type { ExportBuilder, ExportRecord, MatchesPattern, Resolver } from './type.js';

export interface ExportBuilderHost {
  matchesPattern: MatchesPattern;
  getCSSModule: (path: string) => CSSModule | undefined;
  resolver: Resolver;
}

/**
 * A builder for exported token records of CSS modules.
 */
// TODO: Handle same token name from different modules
export function createExportBuilder(host: ExportBuilderHost): ExportBuilder {
  const cache = new Map<string, ExportRecord>();
  const importedCSSModulesCache = new Map<string, CSSModule[]>();

  /** Returns the CSS modules that the `@import` rules of the CSS module refer to. */
  function getImportedCSSModules({ fileName, tokenImporters }: CSSModule): CSSModule[] {
    const cached = importedCSSModulesCache.get(fileName);
    if (cached) return cached;

    const result: CSSModule[] = [];
    for (const { type, from } of tokenImporters) {
      if (type !== 'all') continue;
      const resolved = host.resolver(from, { request: fileName });
      const imported = resolved && host.matchesPattern(resolved) && host.getCSSModule(resolved);
      if (imported) result.push(imported);
    }
    importedCSSModulesCache.set(fileName, result);
    return result;
  }

  function build(cssModule: CSSModule): ExportRecord {
    const cached = cache.get(cssModule.fileName);
    if (cached) return cached;

    const result: ExportRecord = { allTokens: [] };
    // The loop also visits the modules added by its body. It visits each module once even if modules import each other.
    const cssModules = new Map([[cssModule.fileName, cssModule]]);
    for (const visited of cssModules.values()) {
      result.allTokens.push(...visited.localTokens.map((t) => t.name));
      for (const tokenImporter of visited.tokenImporters) {
        if (tokenImporter.type !== 'named') continue;
        result.allTokens.push(...tokenImporter.entries.map(({ name, localName }) => localName ?? name));
      }
      for (const imported of getImportedCSSModules(visited)) cssModules.set(imported.fileName, imported);
    }
    cache.set(cssModule.fileName, result);
    return result;
  }
  function clearCache() {
    cache.clear();
    importedCSSModulesCache.clear();
  }
  return { build, clearCache };
}
