import type { OptionDiagnostic } from './protocol.js';

/** The options of the mapper, given as `options` of its entry in `contentMappers`. */
export interface ContentMapperOptions {
  animation: boolean;
  dashedIdents: boolean;
  container: boolean;
}

const DEFAULT_OPTIONS: ContentMapperOptions = {
  animation: true,
  dashedIdents: false,
  container: false,
};

const BOOLEAN_OPTION_NAMES = [
  'animation',
  'dashedIdents',
  'container',
] as const satisfies (keyof ContentMapperOptions)[];

// Code 0 is shared by the diagnostics of core (see `transformer.ts`), so the codes here start from 1.
const OPTIONS_NOT_OBJECT_CODE = 1;
const OPTION_NOT_BOOLEAN_CODE = 2;

export interface ParseOptionsResult {
  options: ContentMapperOptions;
  diagnostics: OptionDiagnostic[];
}

/**
 * Parses the raw `options` of the mapper's entry. An invalid value is reported as a diagnostic, and
 * the default value is used in its place. Unknown properties are ignored.
 */
export function parseOptions(raw: unknown): ParseOptionsResult {
  if (raw === undefined) return { options: { ...DEFAULT_OPTIONS }, diagnostics: [] };
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return {
      options: { ...DEFAULT_OPTIONS },
      diagnostics: [{ path: [], messageText: '`options` must be an object.', code: OPTIONS_NOT_OBJECT_CODE }],
    };
  }
  const options = { ...DEFAULT_OPTIONS };
  const diagnostics: OptionDiagnostic[] = [];
  for (const name of BOOLEAN_OPTION_NAMES) {
    if (!(name in raw)) continue;
    const value = (raw as Record<string, unknown>)[name];
    if (typeof value === 'boolean') {
      options[name] = value;
    } else {
      diagnostics.push({ path: [name], messageText: `\`${name}\` must be a boolean.`, code: OPTION_NOT_BOOLEAN_CODE });
    }
  }
  return { options, diagnostics };
}
