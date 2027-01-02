---
'@css-modules-kit/core-strada': patch
'@css-modules-kit/ts-plugin': patch
'@css-modules-kit/codegen': patch
'css-modules-kit-vscode': patch
---

fix(core-strada, ts-plugin, codegen, vscode): resolve specifiers without `.css` to the CSS module when `compilerOptions.moduleSuffixes` contains `.css`
