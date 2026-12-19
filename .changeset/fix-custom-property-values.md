---
'@css-modules-kit/core': patch
'@css-modules-kit/ts-plugin': patch
'css-modules-kit-vscode': patch
---

fix(core, ts-plugin, vscode): fix false errors and extra tokens caused by custom property values that contain declarations (e.g. `--a: { animation-name: b }`) in files without CSS syntax errors
