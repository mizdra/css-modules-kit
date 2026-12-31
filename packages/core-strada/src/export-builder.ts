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

  function build(cssModule: CSSModule): ExportRecord {
    const cached = cache.get(cssModule.fileName);
    if (cached) return cached;

    const result: ExportRecord = { allTokens: [] };
    // The loop also visits the modules added by its body. It visits each module once even if modules import each other.
    const cssModules = new Map([[cssModule.fileName, cssModule]]);
    for (const [fileName, { localTokens, tokenImporters }] of cssModules) {
      result.allTokens.push(...localTokens.map((t) => t.name));

      for (const tokenImporter of tokenImporters) {
        if (tokenImporter.type === 'named') {
          result.allTokens.push(...tokenImporter.entries.map(({ name, localName }) => localName ?? name));
          continue;
        }
        const from = host.resolver(tokenImporter.from, { request: fileName });
        const imported = from && host.matchesPattern(from) && host.getCSSModule(from);
        if (imported) cssModules.set(from, imported);
      }
    }
    cache.set(cssModule.fileName, result);
    return result;
  }
  function clearCache() {
    cache.clear();
  }
  return { build, clearCache };
}
