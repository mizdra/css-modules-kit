import stylelint from 'stylelint';
import { describe, expect, test } from 'vite-plus/test';
import recommendedConfig from './recommended.js';

/** Lint the code with the `languageOptions` of the recommended config, and return the names of the reported rules. */
async function lint(code: string): Promise<string[]> {
  const { results } = await stylelint.lint({
    code,
    config: {
      languageOptions: recommendedConfig.languageOptions!,
      rules: { 'declaration-property-value-no-unknown': true },
    },
  });
  return results.flatMap((result) => result.warnings.map((warning) => warning.rule));
}

describe('languageOptions', () => {
  describe('composes', () => {
    test.each([
      `a`,
      `a b`,
      `a, b`,
      `global(a) b`,
      `a from './test.module.css'`,
      `a b from './test.module.css'`,
      `a, b from './test.module.css'`,
      `a from './test1.module.css', b from './test2.module.css'`,
      `a from global`,
      `global(a) from './test.module.css'`,
    ])('accepts `%s`', async (value) => {
      expect(await lint(`.foo { composes: ${value}; }`)).toStrictEqual([]);
    });

    test.each([
      `from './test.module.css'`,
      `a from './test.module.css' b`,
      `a b './test.module.css'`,
      `a,`,
      `1`,
      `global()`,
      `local(a)`,
    ])('rejects `%s`', async (value) => {
      expect(await lint(`.foo { composes: ${value}; }`)).toStrictEqual(['declaration-property-value-no-unknown']);
    });
  });
});
