import type { ESTree } from 'vite-plus/lint/plugins';
import { definePlugin, defineRule } from 'vite-plus/lint/plugins';

export type RestrictedSyntax = Record<'selector' | 'message', string>;

/** The same rule as `no-restricted-syntax` of ESLint. Oxlint does not have it. */
export const noRestrictedSyntax = defineRule({
  meta: { schema: { type: 'array' } },
  create(context) {
    const visitors = (context.options as unknown as RestrictedSyntax[]).map(({ selector, message }) => [
      selector,
      (node: ESTree.Node) => context.report({ node, message }),
    ]);
    return Object.fromEntries(visitors);
  },
});

export default definePlugin({
  meta: { name: 'css-modules-kit' },
  rules: { 'no-restricted-syntax': noRestrictedSyntax },
});
