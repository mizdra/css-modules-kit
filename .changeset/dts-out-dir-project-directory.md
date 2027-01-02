---
'@css-modules-kit/ts-plugin': patch
'@css-modules-kit/codegen': patch
'css-modules-kit-vscode': patch
---

fix(ts-plugin, codegen, vscode): fix watch mode and module resolution with `compilerOptions.rootDirs` for a project whose `cmkOptions.dtsOutDir` is the project directory
