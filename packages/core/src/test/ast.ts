import type { AtRule, Declaration, Root, Rule } from 'postcss';
import { parseCSS } from '../parser/css-parser.js';

export function fakeRoot(text: string, from?: string): Root {
  return parseCSS(text, from || '/test/test.css');
}

export function fakeRules(root: Root): Rule[] {
  const results: Rule[] = [];
  root.walkRules((rule) => {
    results.push(rule);
  });
  return results;
}

export function fakeDeclaration(css: string): Declaration {
  const root = fakeRoot(css);
  const rule = root.first;
  if (rule === undefined || rule.type !== 'rule') throw new Error('expected a rule');
  const decl = rule.first;
  if (decl === undefined || decl.type !== 'decl') throw new Error('expected a declaration');
  return decl;
}

export function fakeAtRule(css: string): AtRule {
  const root = fakeRoot(css);
  const atRule = root.first;
  if (atRule === undefined || atRule.type !== 'atrule') throw new Error('expected an at-rule');
  return atRule;
}
