---
'@css-modules-kit/core-strada': patch
'@css-modules-kit/ts-plugin': patch
'@css-modules-kit/codegen': patch
'css-modules-kit-vscode': patch
---

fix(core-strada, ts-plugin, codegen, vscode): exclude `compilerOptions.outDir` and `compilerOptions.declarationDir` when `exclude` is not specified, as TypeScript does
