import type { Config } from 'stylelint';

const recommendedConfig: Config = {
  plugins: ['@css-modules-kit/stylelint-plugin'],
  languageOptions: {
    syntax: {
      types: {
        // Example:
        // - `animation-name: local(a), global(b);`
        // - `@keyframes :global(a) {...}`
        //
        // ref: https://github.com/css-modules/postcss-modules-local-by-default/blob/38119276608ef14821797cfc0242b3c7dead69af/src/index.js
        'keyframes-name': '| local(<custom-ident>) | global(<custom-ident>) | : global(<custom-ident>)',
      },
      atRules: {
        value: {
          // Example:
          // - `@value a: #123;`
          // - `@value empty:;`
          // - `@value withoutSemicolon #123;`
          // - `@value a from './test.module.css';`
          // - `@value a, b from './test.module.css';`
          // - `@value a as aliased_a from './test.module.css';`
          //
          // CSS Modules Kit does not support the following for implementation simplicity:
          // - `@value (a, b) from '...';`
          // - `@value a from moduleName;`
          //
          // ref: https://github.com/css-modules/postcss-icss-values/blob/acdf34a62cc2537a9507b1e9fd34db486e5cb0f8/test/test.js
          prelude:
            '[ <custom-ident> | <dimension-token> ] :? <declaration-value>? | [ [ <custom-ident> [ as <custom-ident> ]? ]# from <string> ]',
        },
      },
      properties: {
        // Example:
        // - `composes: a;`
        // - `composes: a from './test.module.css';`
        // - `composes: a, b from './test.module.css';`
        // - `composes: a b from './test.module.css';`
        // - `composes: a from './test1.module.css', b from './test2.module.css';`
        // - `composes: a from global;`
        // - `composes: global(a) from './test.module.css';`
        //
        // ref: https://github.com/css-modules/postcss-modules-extract-imports/blob/16f9c570e517cf3558b88cf96dcadf794230965a/src/index.js
        composes: '[ [ <custom-ident> | global(<custom-ident>) ]+ [ from [ <string> | global ] ]? ]#',
      },
    },
  },
  rules: {
    'css-modules-kit/no-unused-class-names': true,
    'css-modules-kit/no-missing-component-file': true,
  },
};

export default recommendedConfig;
