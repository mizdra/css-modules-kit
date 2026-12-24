# @css-modules-kit/stylelint-plugin

## 2.0.2

### Patch Changes

- Updated dependencies []:
  - @css-modules-kit/core@2.0.2

## 2.0.1

### Patch Changes

- Updated dependencies []:
  - @css-modules-kit/core@2.0.1

## 2.0.0

### Major Changes

- [#485](https://github.com/mizdra/css-modules-kit/pull/485) [`05f2b00`](https://github.com/mizdra/css-modules-kit/commit/05f2b00211259ab1358af7418f5eb21bbfcf25c9) - Require Node.js >=22.22.0.

### Minor Changes

- [#494](https://github.com/mizdra/css-modules-kit/pull/494) [`04ddc38`](https://github.com/mizdra/css-modules-kit/commit/04ddc3895bfd439b5d5fbeafcfbf390ad4917b06) - feat: support Stylelint v18, and relax the peer dependency range of `stylelint` to `>=16.0.0`

### Patch Changes

- [#493](https://github.com/mizdra/css-modules-kit/pull/493) [`9802830`](https://github.com/mizdra/css-modules-kit/commit/9802830439ac6662ba62f6bed45c1caea84734c9) - fix: fix false positives of `declaration-property-value-no-unknown` for `composes`

- [#491](https://github.com/mizdra/css-modules-kit/pull/491) [`321ca9a`](https://github.com/mizdra/css-modules-kit/commit/321ca9a0b5321f2e7352a9bb7fce0393c547cdfe) - fix: fix the wrong locations of class names and IDs after a comment in a selector, and on the second and later lines of a selector in an indented rule
- Updated dependencies [[`96e502c`](https://github.com/mizdra/css-modules-kit/commit/96e502c809186b359f6ea0fddbb93033a00de9b3), [`321ca9a`](https://github.com/mizdra/css-modules-kit/commit/321ca9a0b5321f2e7352a9bb7fce0393c547cdfe), [`05f2b00`](https://github.com/mizdra/css-modules-kit/commit/05f2b00211259ab1358af7418f5eb21bbfcf25c9), [`61c1930`](https://github.com/mizdra/css-modules-kit/commit/61c1930ca0becef809413617c0ad45c5641baa75), [`9072e68`](https://github.com/mizdra/css-modules-kit/commit/9072e68cdcf228ce9e1447bf73593e96b4a5d1e8), [`96e502c`](https://github.com/mizdra/css-modules-kit/commit/96e502c809186b359f6ea0fddbb93033a00de9b3), [`4430842`](https://github.com/mizdra/css-modules-kit/commit/4430842bc749b2abbc8f46a51f88b0a23cc2a97b), [`f5aefc0`](https://github.com/mizdra/css-modules-kit/commit/f5aefc0aa58d183ac5f1b7233be96f0636907ef1)]:
  - @css-modules-kit/core@2.0.0

## 1.4.2

### Patch Changes

- [#470](https://github.com/mizdra/css-modules-kit/pull/470) [`8b7e191`](https://github.com/mizdra/css-modules-kit/commit/8b7e19189c3498009d47879294ca28b1f8de6fa2) - deps: stop depending on `@css-modules-kit/core-strada` from `@css-modules-kit/eslint-plugin` and `@css-modules-kit/stylelint-plugin`

- [#466](https://github.com/mizdra/css-modules-kit/pull/466) [`d43493e`](https://github.com/mizdra/css-modules-kit/commit/d43493e5d62ee96491b30c1cbb5fe912d8863f2f) - deps: move the code shared by ts-plugin and codegen, the tools that run on the API of TypeScript 6 or earlier, from `@css-modules-kit/core` to the new `@css-modules-kit/core-strada`

- Updated dependencies [[`d43493e`](https://github.com/mizdra/css-modules-kit/commit/d43493e5d62ee96491b30c1cbb5fe912d8863f2f)]:
  - @css-modules-kit/core@1.4.2

## 1.4.1

### Patch Changes

- [#463](https://github.com/mizdra/css-modules-kit/pull/463) [`a2d2c56`](https://github.com/mizdra/css-modules-kit/commit/a2d2c562e3c92b83e25dbbb8511c26cdc3077530) - fix(ts-plugin, codegen, eslint-plugin, stylelint-plugin): depend on the exact version of `@css-modules-kit/core`, because its API may change in any release

- Updated dependencies [[`4eb1703`](https://github.com/mizdra/css-modules-kit/commit/4eb1703874422ce80769433a43def141d2caca92), [`0b430c8`](https://github.com/mizdra/css-modules-kit/commit/0b430c8dda69a8f85c3d06cbc586837e68f3eb81), [`cc5b46c`](https://github.com/mizdra/css-modules-kit/commit/cc5b46c836f0cd9899ad6858723a16242b08c6b0)]:
  - @css-modules-kit/core@1.4.1

## 1.4.0

### Patch Changes

- Updated dependencies [[`fb19123`](https://github.com/mizdra/css-modules-kit/commit/fb19123a8887f91f8fdd2d693726b74ab14ca418), [`85196f9`](https://github.com/mizdra/css-modules-kit/commit/85196f9c8c5ee50768db91b4a8f02cc85813aaaa), [`c2ce4f3`](https://github.com/mizdra/css-modules-kit/commit/c2ce4f3f1d79d40abb939dc196b6165b2cd577e2), [`eaafd2c`](https://github.com/mizdra/css-modules-kit/commit/eaafd2c9b1f57b4778f18b99e2a171a6ae809acd), [`5f24d86`](https://github.com/mizdra/css-modules-kit/commit/5f24d863845c2d88a2a2e27987893b8fdad764c6), [`eb850ed`](https://github.com/mizdra/css-modules-kit/commit/eb850ed498b5ba5f4af6681d375727684abdc1c4), [`4a8630f`](https://github.com/mizdra/css-modules-kit/commit/4a8630ffbe8ea46693c09363be9b0924ea58dac6)]:
  - @css-modules-kit/core@1.4.0

## 1.3.0

### Patch Changes

- [#408](https://github.com/mizdra/css-modules-kit/pull/408) [`947d06d`](https://github.com/mizdra/css-modules-kit/commit/947d06de88d762f14a09ffeb6c3afb1e69c04f64) - feat(core, ts-plugin, eslint-plugin, stylelint-plugin): support composes property

  Class names referenced via `composes: foo;` are now linked back to the `.foo {...}` declaration. Go to Definition jumps from a reference to the declaration, Find All References lists every reference site, and Rename updates the declaration and every reference together. Space-separated names (`composes: foo bar;`), comma-separated names (`composes: foo, bar;`), and mixes of both are supported. `composes: global(foo);`, `composes: foo from global;`, and `composes: foo from '<specifier>';` do not produce references (support for `from '<specifier>'` is planned).

  Two diagnostics are also emitted for invalid usage:

  - Parse phase: a `from` clause not followed by a quoted specifier or the `global` keyword is reported.
  - Check phase: references that resolve to neither a locally defined token nor an imported token are reported as `Cannot find token '<name>'.`.

  The `no-unused-class-names` rule in eslint-plugin and stylelint-plugin now treats names referenced via `composes` from within the same CSS as used, so they are no longer reported as unused.

- Updated dependencies [[`e9315e4`](https://github.com/mizdra/css-modules-kit/commit/e9315e49ea9acbaa21196435ce463e6dd7efc94b), [`a247518`](https://github.com/mizdra/css-modules-kit/commit/a247518bd1ae67d02f3193fb052eaf50acde2ff8), [`4f59d0c`](https://github.com/mizdra/css-modules-kit/commit/4f59d0c6b5ab336d1e9a3eaa0d3763c8185032f2), [`947d06d`](https://github.com/mizdra/css-modules-kit/commit/947d06de88d762f14a09ffeb6c3afb1e69c04f64), [`f40f511`](https://github.com/mizdra/css-modules-kit/commit/f40f5118158ffa2126eb9e23bbe6b7bf09efba63)]:
  - @css-modules-kit/core@1.3.0

## 1.2.0

### Patch Changes

- [#389](https://github.com/mizdra/css-modules-kit/pull/389) [`ab602bf`](https://github.com/mizdra/css-modules-kit/commit/ab602bf9f4b8e82bcaf3d951b0cb7bb94719ee83) - feat(core, ts-plugin, eslint-plugin, stylelint-plugin): support animation-name property

  `animation-name: foo;` is now linked back to the `@keyframes foo {...}` declaration. Go to Definition jumps from a reference to the declaration, Find All References lists every reference site, and Rename updates the declaration and every reference together. Comma-separated names (`animation-name: foo, bar;`), `local()` / `global()` notation, and vendor prefixes (`-webkit-animation-name`) are all supported. References to `@keyframes` defined in another file via `@import` are resolved as well.

  Two diagnostics are also emitted for invalid usage:

  - Parse phase: malformed `local(...)` calls (empty, multiple identifiers, or non-identifier nodes such as a nested function) are reported.
  - Check phase: token references that resolve to neither a locally defined token nor an imported token are reported as `Cannot find token '<name>'.`.

  The `no-unused-class-names` rule in eslint-plugin and stylelint-plugin now treats names referenced via `animation-name` from within the same CSS as used, so they are no longer reported as unused.

- Updated dependencies [[`f758c23`](https://github.com/mizdra/css-modules-kit/commit/f758c23836878624553dcd44a920a76c5505b4d6), [`2d672a6`](https://github.com/mizdra/css-modules-kit/commit/2d672a68296d88922d1294268cee2eddcb62115b), [`bf028b1`](https://github.com/mizdra/css-modules-kit/commit/bf028b15fd2503fa3596fb079755ea0138406e97), [`ab602bf`](https://github.com/mizdra/css-modules-kit/commit/ab602bf9f4b8e82bcaf3d951b0cb7bb94719ee83), [`feff13f`](https://github.com/mizdra/css-modules-kit/commit/feff13f30419511dc736594269425d2924c189f4), [`d0c1750`](https://github.com/mizdra/css-modules-kit/commit/d0c17500bf51450a3d722b13b0159a96890c786d)]:
  - @css-modules-kit/core@1.2.0

## 1.1.0

### Patch Changes

- Updated dependencies [[`cb89044`](https://github.com/mizdra/css-modules-kit/commit/cb890443d1bd1ec9985dca8e168e8ea0c1c12730), [`3da75ab`](https://github.com/mizdra/css-modules-kit/commit/3da75ab72251cd5c9465f4b7a92b9475b6436a39), [`efe7e30`](https://github.com/mizdra/css-modules-kit/commit/efe7e304333b93a9295c35efc4af987f3ad8e62c)]:
  - @css-modules-kit/core@1.1.0

## 1.0.0

### Major Changes

- [#362](https://github.com/mizdra/css-modules-kit/pull/362) [`e1f2983`](https://github.com/mizdra/css-modules-kit/commit/e1f2983c5040159ac97ba34f26c8b26f72d2f4ae) - Drop Node.js 20 support and require Node.js >=22.12.0.

### Patch Changes

- Updated dependencies [[`cc5f4c8`](https://github.com/mizdra/css-modules-kit/commit/cc5f4c8bd2c0cf49d582852150357669c1d9ea6b), [`d51cf0f`](https://github.com/mizdra/css-modules-kit/commit/d51cf0fdcb7f8f9677cf40fc3e8f621a6e16b501), [`e1f2983`](https://github.com/mizdra/css-modules-kit/commit/e1f2983c5040159ac97ba34f26c8b26f72d2f4ae), [`0f570c1`](https://github.com/mizdra/css-modules-kit/commit/0f570c17f698c7dd6239931ffcf6ae61ff40e867), [`f615cce`](https://github.com/mizdra/css-modules-kit/commit/f615cce4dc35f5b4c63215d57f98c05e13b4db47)]:
  - @css-modules-kit/core@1.0.0

## 0.10.0

### Minor Changes

- [#346](https://github.com/mizdra/css-modules-kit/pull/346) [`02d1e48`](https://github.com/mizdra/css-modules-kit/commit/02d1e484d72e94566405e36cd91469fdce39ddcf) Thanks [@tobigumo](https://github.com/tobigumo)! - feat(stylelint-plugin): support stylelint v17

### Patch Changes

- [#341](https://github.com/mizdra/css-modules-kit/pull/341) [`70660f4`](https://github.com/mizdra/css-modules-kit/commit/70660f4146ad499988c5239d839951495d8a0703) - chore: migrate from Prettier to oxfmt

- Updated dependencies [[`727f295`](https://github.com/mizdra/css-modules-kit/commit/727f29598cc3256dfaccff1d1582e7f74189e4f4), [`70660f4`](https://github.com/mizdra/css-modules-kit/commit/70660f4146ad499988c5239d839951495d8a0703)]:
  - @css-modules-kit/core@0.10.0

## 0.9.0

### Patch Changes

- Updated dependencies [[`d89f583`](https://github.com/mizdra/css-modules-kit/commit/d89f583c96176164dc05b5fd77cd5851738cd31b), [`9b9aeae`](https://github.com/mizdra/css-modules-kit/commit/9b9aeae02196db948975fecd5177e0de0a1477eb), [`9ca81da`](https://github.com/mizdra/css-modules-kit/commit/9ca81da5d6a8f101aaafd9ba1fce5eb329ac2ac9), [`61f228a`](https://github.com/mizdra/css-modules-kit/commit/61f228a13908f69588bae7d52dc0c656d5eaff17)]:
  - @css-modules-kit/core@0.9.0

## 0.8.1

### Patch Changes

- [#318](https://github.com/mizdra/css-modules-kit/pull/318) [`ece6603`](https://github.com/mizdra/css-modules-kit/commit/ece6603058cb303df389969aba74648f4ed7ef68) - chore: synchronize versions across all packages (except zed)

- Updated dependencies [[`61cb7a5`](https://github.com/mizdra/css-modules-kit/commit/61cb7a5d4d0f2514c85f2f430ee2080de2f1573a), [`df01b95`](https://github.com/mizdra/css-modules-kit/commit/df01b95d3177e8fd486b8b8a36873915b989de75), [`707df0c`](https://github.com/mizdra/css-modules-kit/commit/707df0c75939699bec4a1d438f04aebe2a17a3db), [`ece6603`](https://github.com/mizdra/css-modules-kit/commit/ece6603058cb303df389969aba74648f4ed7ef68)]:
  - @css-modules-kit/core@0.8.1

## 0.5.0

### Minor Changes

- [#286](https://github.com/mizdra/css-modules-kit/pull/286) [`352f53c`](https://github.com/mizdra/css-modules-kit/commit/352f53c2b9a3fbdfbf1493aa53c61bbb99246ee9) - chore: migrate from CJS to ESM

### Patch Changes

- Updated dependencies [[`673b45a`](https://github.com/mizdra/css-modules-kit/commit/673b45aa30152e80a251e1234aa1c8e4c327d6e9), [`b5cdd4a`](https://github.com/mizdra/css-modules-kit/commit/b5cdd4a1df3af54a156a9be886c056b2db48fcab), [`92d7918`](https://github.com/mizdra/css-modules-kit/commit/92d7918669a5cc79ad8c0de3e3a8bb784844b72e), [`0128985`](https://github.com/mizdra/css-modules-kit/commit/012898565db011194d30f7718f913a5053855794), [`32ecdc2`](https://github.com/mizdra/css-modules-kit/commit/32ecdc2f8b720bc9ab1d85d41e4fb45fe6510658), [`b5cdd4a`](https://github.com/mizdra/css-modules-kit/commit/b5cdd4a1df3af54a156a9be886c056b2db48fcab), [`4318015`](https://github.com/mizdra/css-modules-kit/commit/4318015b66dae10da4ebd15048628c9cc133bffe), [`b5cdd4a`](https://github.com/mizdra/css-modules-kit/commit/b5cdd4a1df3af54a156a9be886c056b2db48fcab), [`352f53c`](https://github.com/mizdra/css-modules-kit/commit/352f53c2b9a3fbdfbf1493aa53c61bbb99246ee9)]:
  - @css-modules-kit/core@0.8.0

## 0.4.1

### Patch Changes

- Updated dependencies [[`d1c2051`](https://github.com/mizdra/css-modules-kit/commit/d1c20511cbee75a39a306c28b8898d070404a180), [`60b7515`](https://github.com/mizdra/css-modules-kit/commit/60b7515151f426ed283e5e515d5056460c68926c), [`4d661a1`](https://github.com/mizdra/css-modules-kit/commit/4d661a195a90b34c43d4f7e2fa7def83762ffee4), [`87e1aef`](https://github.com/mizdra/css-modules-kit/commit/87e1aef2b6a2f308bf0af76dc1a914b4eebac283), [`c36be81`](https://github.com/mizdra/css-modules-kit/commit/c36be819ea5f405ade9d1aa6f0c47e428ca3755d)]:
  - @css-modules-kit/core@0.7.0

## 0.4.0

### Minor Changes

- 66ea122: feat: allow `require('@css-modules-kit/stylelint-plugin')`

### Patch Changes

- f81c8a8: refactor: refactor the syntax definition of `composes` property in stylelint-plugin
- Updated dependencies [b167f2c]
- Updated dependencies [1f44d73]
  - @css-modules-kit/core@0.6.0

## 0.3.2

### Patch Changes

- Updated dependencies [9c20f15]
- Updated dependencies [9c20f15]
- Updated dependencies [61e053d]
- Updated dependencies [15dcba8]
- Updated dependencies [b38f9d3]
- Updated dependencies [d0a6685]
  - @css-modules-kit/core@0.5.0

## 0.3.1

### Patch Changes

- Updated dependencies [15209ea]
- Updated dependencies [5a8adb7]
- Updated dependencies [90ddb64]
  - @css-modules-kit/core@0.4.0

## 0.3.0

### Minor Changes

- 91c21eb: feat: support Node.js >=20.19.0

### Patch Changes

- Updated dependencies [91c21eb]
- Updated dependencies [fb0563d]
- Updated dependencies [9b40191]
  - @css-modules-kit/core@0.3.0

## 0.2.0

### Minor Changes

- af72925: feat!: rename stylelint config
- a1b4c70: feat: add documentation link for lint rules
- 3dfa5fd: feat: add `@css-modules-kit/stylelint-plugin/config`

### Patch Changes

- Updated dependencies [385bdc3]
- Updated dependencies [2b1f0fe]
- Updated dependencies [6ecc738]
- Updated dependencies [2fde8ec]
- Updated dependencies [819e023]
- Updated dependencies [2bd2165]
  - @css-modules-kit/core@0.2.0

## 0.1.0

### Minor Changes

- e899e5e: refactor: move `findUsedTokenNames` to core

### Patch Changes

- Updated dependencies [e899e5e]
  - @css-modules-kit/core@0.1.0

## 0.0.5

### Patch Changes

- 7df2e70: Release test
- Updated dependencies [7df2e70]
  - @css-modules-kit/core@0.0.5

## 0.0.4

### Patch Changes

- Updated dependencies [2eb908f]
  - @css-modules-kit/core@0.0.4

## 0.0.3

### Patch Changes

- 508b4b6: Retry publishing
- Updated dependencies [508b4b6]
  - @css-modules-kit/core@0.0.3

## 0.0.2

### Patch Changes

- Updated dependencies [251ba5b]
- Updated dependencies [fa1d6a9]
  - @css-modules-kit/core@0.0.2

## 0.0.1

### Patch Changes

- 434f3da: first release
- Updated dependencies [434f3da]
  - @css-modules-kit/core@0.0.1
