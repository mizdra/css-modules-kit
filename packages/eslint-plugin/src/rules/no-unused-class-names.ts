import { basename } from 'node:path';
import { findComponentFileSync, findUsedTokenNames, isCSSModuleFile, parseRule } from '@css-modules-kit/core';
import type { Rule } from 'eslint';
import safeParser from 'postcss-safe-parser';
import { readFile } from '../util.js';

export const noUnusedClassNames: Rule.RuleModule = {
  meta: {
    type: 'problem',
    // oxlint-disable-next-line typescript/no-deprecated -- Replacing this with `languages` would add runtime validation to existing ESLint configs.
    language: 'css/css',
    messages: {
      disallow: '"{{className}}" is defined but never used in "{{componentFileName}}"',
    },
    docs: {
      description: 'Disallow unused class names in CSS module files',
      recommended: true,
      url: 'https://github.com/mizdra/css-modules-kit/blob/main/packages/eslint-plugin/docs/rules/no-unused-class-names.md',
    },
  },
  create(context) {
    const fileName = context.filename;
    if (fileName === undefined || !isCSSModuleFile(fileName)) return {};

    const componentFile = findComponentFileSync(fileName, readFile);

    // If the corresponding component file is not found, it is treated as a CSS Module file shared by the entire project.
    // It is difficult to determine where class names in a shared CSS Module file are used. Therefore, it is
    // assumed that all class names are used.
    if (componentFile === undefined) return {};

    // The cast works around the types of postcss-safe-parser, which declare the return type as `Document | Root`
    // although it always returns `Root`. `Root` is taken from `findUsedTokenNames` because postcss is not a
    // dependency of this package.
    // `map: false` stops postcss from loading the source map from the `sourceMappingURL` comment.
    // Otherwise, it throws an error for an unsupported annotation or reads the file it points to.
    const root = safeParser(context.sourceCode.text, { from: fileName, map: false }) as Parameters<
      typeof findUsedTokenNames
    >[1];
    const usedTokenNames = findUsedTokenNames(componentFile.text, root);

    root.walkRules((rule) => {
      const { localSelectors } = parseRule(rule);

      for (const localSelector of localSelectors) {
        if (localSelector.type !== 'class') continue;
        if (!usedTokenNames.has(localSelector.name)) {
          context.report({
            loc: {
              start: {
                line: localSelector.loc.start.line,
                column: localSelector.loc.start.column,
              },
              end: {
                line: localSelector.loc.end.line,
                column: localSelector.loc.end.column,
              },
            },
            messageId: 'disallow',
            data: {
              className: localSelector.name,
              componentFileName: basename(componentFile.fileName),
            },
          });
        }
      }
    });
    return {};
  },
};
