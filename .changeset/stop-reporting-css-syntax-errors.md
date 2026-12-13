---
'@css-modules-kit/core': major
'@css-modules-kit/codegen': major
'@css-modules-kit/content-mapper': minor
---

feat(core, codegen, content-mapper)!: stop reporting CSS syntax errors

CSS syntax errors such as an unclosed block are no longer reported, and they alone no longer make `cmk` fail. However, if a syntax error prevents a token from being read, the places that refer to the token may be reported as errors.

Until now, whether they were reported depended on the tool. codegen and content-mapper reported them, but ts-plugin did not, because the CSS Language Server of your editor already reports them and the same error would appear twice. Now all the tools behave like ts-plugin: they report only the errors specific to CSS Modules, and leave detecting CSS syntax errors to bundlers and to the CSS Language Server of your editor.

If you rely on `cmk` to detect them in CI, run the build of your bundler or a linter such as Stylelint in CI instead.
