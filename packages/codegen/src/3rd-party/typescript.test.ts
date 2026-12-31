import ts from 'typescript';
import { afterEach, expect, test, vi } from 'vite-plus/test';
import { shouldBePretty } from './typescript.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

// `NO_COLOR` is defined by https://no-color.org.
test.each([
  { pretty: undefined, isTTY: true, NO_COLOR: undefined, expected: true },
  { pretty: undefined, isTTY: true, NO_COLOR: '', expected: true },
  { pretty: undefined, isTTY: true, NO_COLOR: '1', expected: false },
  { pretty: undefined, isTTY: false, NO_COLOR: undefined, expected: false },
  { pretty: true, isTTY: false, NO_COLOR: '1', expected: true },
  { pretty: false, isTTY: true, NO_COLOR: undefined, expected: false },
])(
  'returns $expected if `--pretty` is $pretty, the output is a TTY is $isTTY, and `NO_COLOR` is $NO_COLOR',
  ({ pretty, isTTY, NO_COLOR, expected }) => {
    vi.spyOn(ts.sys as Required<ts.System>, 'writeOutputIsTTY').mockReturnValue(isTTY);
    vi.stubEnv('NO_COLOR', NO_COLOR);
    expect(shouldBePretty(pretty)).toBe(expected);
  },
);
