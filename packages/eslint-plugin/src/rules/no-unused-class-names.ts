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
    const root = safeParser(context.sourceCode.text, { from: fileName }) as Parameters<typeof findUsedTokenNames>[1];
    const usedTokenNames = findUsedTokenNames(componentFile.text, root);

    root.walkRules((rule) => {
      const { classSelectors } = parseRule(rule);

      for (const classSelector of classSelectors) {
        if (!usedTokenNames.has(classSelector.name)) {
          context.report({
            loc: {
              start: {
                line: classSelector.loc.start.line,
                column: classSelector.loc.start.column,
              },
              end: {
                line: classSelector.loc.end.line,
                column: classSelector.loc.end.column,
              },
            },
            messageId: 'disallow',
            data: {
              className: classSelector.name,
              componentFileName: basename(componentFile.fileName),
            },
          });
        }
      }
    });
    return {};
  },
};
