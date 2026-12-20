import { describe, expect, test } from 'vite-plus/test';
import { parseOptions } from './options.js';

const defaultOptions = { animation: true, dashedIdents: false, container: false };

describe('parseOptions', () => {
  test('returns the default options when options are not given', () => {
    expect(parseOptions(undefined)).toStrictEqual({ options: defaultOptions, diagnostics: [] });
  });

  test('reads boolean values of the options', () => {
    expect(parseOptions({ animation: false, dashedIdents: true, container: true })).toStrictEqual({
      options: { animation: false, dashedIdents: true, container: true },
      diagnostics: [],
    });
  });

  test.each([null, [], 'animation'])('returns a diagnostic and the default options when options are %j', (raw) => {
    expect(parseOptions(raw)).toStrictEqual({
      options: defaultOptions,
      diagnostics: [{ path: [], messageText: '`options` must be an object.', code: 0 }],
    });
  });

  test('returns a diagnostic for an option that is not a boolean and uses its default value', () => {
    expect(parseOptions({ animation: 'false', dashedIdents: true, container: 1 })).toStrictEqual({
      options: { animation: true, dashedIdents: true, container: false },
      diagnostics: [
        { path: ['animation'], messageText: '`animation` must be a boolean.', code: 0 },
        { path: ['container'], messageText: '`container` must be a boolean.', code: 0 },
      ],
    });
  });

  test('ignores unknown options', () => {
    expect(parseOptions({ unknown: 'value', namedExports: 'value' })).toStrictEqual({
      options: defaultOptions,
      diagnostics: [],
    });
  });
});
