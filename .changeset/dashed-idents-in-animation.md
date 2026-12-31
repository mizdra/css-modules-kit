---
'@css-modules-kit/core': patch
'@css-modules-kit/ts-plugin': patch
'@css-modules-kit/codegen': patch
'@css-modules-kit/content-mapper': patch
'css-modules-kit-vscode': patch
---

fix(core, ts-plugin, codegen, content-mapper, vscode): recognize `var(--name)` in `animation`, `animation-name`, `container` and `container-name` when `cmkOptions.dashedIdents` is enabled
