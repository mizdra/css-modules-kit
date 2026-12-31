import { RuleTester } from 'vite-plus/lint/plugins-dev';
import { describe, test } from 'vite-plus/test';
import { noRestrictedSyntax } from './index.js';
import {
  restrictedSyntaxInParser,
  restrictedSyntaxInSource,
  restrictedSyntaxInViteConfig,
} from './restricted-syntax.js';

RuleTester.describe = describe;
RuleTester.it = test;

const options = [...restrictedSyntaxInSource, ...restrictedSyntaxInParser, ...restrictedSyntaxInViteConfig];

// The invalid cases are the code that caused bugs in the past.
new RuleTester({ languageOptions: { parserOptions: { lang: 'ts' } } }).run('no-restricted-syntax', noRestrictedSyntax, {
  valid: [
    'parse(text, { from: fileName, map: false });',
    'parse(path);',
    'try {} catch { safeParser(text, { map: false }); }',
    'text.matchAll(/a/gu); text.replaceAll(/a/gu, "b"); /a/u.test(text);',
    'ts.resolveModuleName(specifier, fileName, compilerOptions, { ...ts.sys });',
    "function a(): ts.LanguageService['findReferences'] { return (...args) => {}; }",
    'export default { projects: [{ extends: true, test: {} }] };',
    "node.value.toLowerCase() === 'from'; node.type === 'word'; node.value === ',';",
  ].map((code) => ({ code, options })),
  invalid: [
    'parse(text, { from: fileName });',
    'const root = safeParser(text, { map: false });',
    'const PATTERN = /a/gu; while ((match = PATTERN.exec(text)) !== null) {}',
    'ts.resolveModuleName(specifier, fileName, { paths }, ts.sys);',
    'const settings = { ...getCompilationSettings() };',
    "function a(): ts.LanguageService['findReferences'] { return (fileName, position) => {}; }",
    "if (node.value === 'from') {}",
    "if (name === 'keyframes') {}",
    'export default { projects: [{ test: { extends: true } }] };',
  ].map((code) => ({ code, options, errors: 1 })),
});
