---
'@css-modules-kit/core': patch
'@css-modules-kit/ts-plugin': patch
'@css-modules-kit/codegen': patch
'@css-modules-kit/content-mapper': patch
'@css-modules-kit/eslint-plugin': patch
'css-modules-kit-vscode': patch
---

fix(core, ts-plugin, codegen, content-mapper, eslint-plugin, vscode): fix crashes caused by `sourceMappingURL` comments (e.g. `/*# sourceMappingURL=data:text/plain,abc */`) by no longer loading source maps from them
