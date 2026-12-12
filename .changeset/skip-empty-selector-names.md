---
'@css-modules-kit/core': patch
'@css-modules-kit/codegen': patch
'@css-modules-kit/ts-plugin': patch
'@css-modules-kit/content-mapper': patch
'css-modules-kit-vscode': patch
---

fix: stop generating tokens from class selectors and ID selectors whose name is empty (e.g. `. {}`)
