---
'@css-modules-kit/core': patch
'@css-modules-kit/ts-plugin': patch
'@css-modules-kit/codegen': patch
'@css-modules-kit/content-mapper': patch
'@css-modules-kit/eslint-plugin': patch
'@css-modules-kit/stylelint-plugin': patch
'css-modules-kit-vscode': patch
---

fix(core, ts-plugin, codegen, content-mapper, eslint-plugin, stylelint-plugin, vscode): recognize `url()` in `@import` and `local()` in `animation-name` case-insensitively, as css-loader does
