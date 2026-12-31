---
'@css-modules-kit/eslint-plugin': patch
'@css-modules-kit/stylelint-plugin': patch
---

fix(eslint-plugin, stylelint-plugin): stop reporting `local()` and `global()` in `animation-name` and `animation`, `@keyframes :global()`, and `@value` names that start with a digit as invalid syntax
