# @css-modules-kit/content-mapper

## 0.3.1

### Patch Changes

- Updated dependencies []:
  - @css-modules-kit/core@2.0.2

## 0.3.0

### Minor Changes

- [#503](https://github.com/mizdra/css-modules-kit/pull/503) [`9652b84`](https://github.com/mizdra/css-modules-kit/commit/9652b841973358c12bd6a18f1c731b861adf8e3e) - feat(content-mapper): support local token references

- [#499](https://github.com/mizdra/css-modules-kit/pull/499) [`78246fb`](https://github.com/mizdra/css-modules-kit/commit/78246fb67be9b23dfef6fa82bbebdbd32b3b4f1f) - feat(content-mapper): support the `animation`, `dashedIdents` and `container` options, given as `options` of the `contentMappers` entry

### Patch Changes

- Updated dependencies []:
  - @css-modules-kit/core@2.0.1

## 0.2.0

### Minor Changes

- [#478](https://github.com/mizdra/css-modules-kit/pull/478) [`90dd7ef`](https://github.com/mizdra/css-modules-kit/commit/90dd7ef9fc872311d370abe75c15662f3a76ff49) - feat: support Rename Symbol for tokens

- [#485](https://github.com/mizdra/css-modules-kit/pull/485) [`05f2b00`](https://github.com/mizdra/css-modules-kit/commit/05f2b00211259ab1358af7418f5eb21bbfcf25c9) - Require Node.js >=22.22.0.

- [#495](https://github.com/mizdra/css-modules-kit/pull/495) [`96e502c`](https://github.com/mizdra/css-modules-kit/commit/96e502c809186b359f6ea0fddbb93033a00de9b3) - feat(core, codegen, content-mapper)!: stop reporting CSS syntax errors

  CSS syntax errors such as an unclosed block are no longer reported.

  Until now, whether they were reported depended on the tool. codegen and content-mapper reported them, but ts-plugin did not, because the CSS Language Server of your editor already reports them and the same error would appear twice. Now all the tools behave like ts-plugin: they report only the errors specific to CSS Modules, and leave detecting CSS syntax errors to bundlers and to the CSS Language Server of your editor.

  If you rely on `cmk` to detect them in CI, run the build of your bundler or a linter such as Stylelint in CI instead.

- [#489](https://github.com/mizdra/css-modules-kit/pull/489) [`4430842`](https://github.com/mizdra/css-modules-kit/commit/4430842bc749b2abbc8f46a51f88b0a23cc2a97b) - feat: support ID selectors (e.g. `#foo`) as tokens

### Patch Changes

- [#481](https://github.com/mizdra/css-modules-kit/pull/481) [`1180f9a`](https://github.com/mizdra/css-modules-kit/commit/1180f9a21892f25ea90e4836290eec9b9b7ccb4e) - fix: stop showing TypeScript hover information on tokens in `*.module.css`

- [#491](https://github.com/mizdra/css-modules-kit/pull/491) [`321ca9a`](https://github.com/mizdra/css-modules-kit/commit/321ca9a0b5321f2e7352a9bb7fce0393c547cdfe) - fix: fix the wrong locations of class names and IDs after a comment in a selector, and on the second and later lines of a selector in an indented rule

- [#490](https://github.com/mizdra/css-modules-kit/pull/490) [`61c1930`](https://github.com/mizdra/css-modules-kit/commit/61c1930ca0becef809413617c0ad45c5641baa75) - fix: stop generating tokens from class selectors and ID selectors whose name is empty (e.g. `. {}`)

- [#496](https://github.com/mizdra/css-modules-kit/pull/496) [`9072e68`](https://github.com/mizdra/css-modules-kit/commit/9072e68cdcf228ce9e1447bf73593e96b4a5d1e8) - fix(core, ts-plugin, codegen, content-mapper, eslint-plugin, vscode): fix crashes caused by `sourceMappingURL` comments (e.g. `/*# sourceMappingURL=data:text/plain,abc */`) by no longer loading source maps from them

- [#492](https://github.com/mizdra/css-modules-kit/pull/492) [`f5aefc0`](https://github.com/mizdra/css-modules-kit/commit/f5aefc0aa58d183ac5f1b7233be96f0636907ef1) - deps: update dependencies
- Updated dependencies [[`96e502c`](https://github.com/mizdra/css-modules-kit/commit/96e502c809186b359f6ea0fddbb93033a00de9b3), [`321ca9a`](https://github.com/mizdra/css-modules-kit/commit/321ca9a0b5321f2e7352a9bb7fce0393c547cdfe), [`05f2b00`](https://github.com/mizdra/css-modules-kit/commit/05f2b00211259ab1358af7418f5eb21bbfcf25c9), [`61c1930`](https://github.com/mizdra/css-modules-kit/commit/61c1930ca0becef809413617c0ad45c5641baa75), [`9072e68`](https://github.com/mizdra/css-modules-kit/commit/9072e68cdcf228ce9e1447bf73593e96b4a5d1e8), [`96e502c`](https://github.com/mizdra/css-modules-kit/commit/96e502c809186b359f6ea0fddbb93033a00de9b3), [`4430842`](https://github.com/mizdra/css-modules-kit/commit/4430842bc749b2abbc8f46a51f88b0a23cc2a97b), [`f5aefc0`](https://github.com/mizdra/css-modules-kit/commit/f5aefc0aa58d183ac5f1b7233be96f0636907ef1)]:
  - @css-modules-kit/core@2.0.0

## 0.1.0

### Minor Changes

- [#457](https://github.com/mizdra/css-modules-kit/pull/457) [`ad16e37`](https://github.com/mizdra/css-modules-kit/commit/ad16e37a0c180d3919cec759126ca055121b67f5) - feat: add `@css-modules-kit/content-mapper`, an experimental content mapper for TypeScript 7

### Patch Changes

- Updated dependencies [[`d43493e`](https://github.com/mizdra/css-modules-kit/commit/d43493e5d62ee96491b30c1cbb5fe912d8863f2f)]:
  - @css-modules-kit/core@1.4.2
