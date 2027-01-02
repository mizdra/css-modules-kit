import { writeFile } from 'node:fs/promises';
import css from '@eslint/css';
import type { Linter } from 'eslint';
import { expect, test } from 'vite-plus/test';
import plugin from './index.js';
import { createESLint } from './test/eslint.js';
import { createIFF } from './test/fixture.js';

/**
 * An example for each syntax that css-modules-kit adds to CSS, and class selectors at different positions.
 * `[|` and `|]` enclose the class names that are unused when a component is empty.
 */
const examples = [
  '@value a: red;',
  '@value a:;',
  '@value a red;',
  '@value 2xl: 1px;',
  '@value a from "./b.module.css";',
  '@value a, b as c from "./b.module.css";',
  '.[|a|] { composes: b; }',
  '.[|a|] { composes: b c; }',
  '.[|a|] { composes: b, c; }',
  '.[|a|] { composes: global(b) c; }',
  '.[|a|] { composes: b from global; }',
  '.[|a|] { composes: b c from "./b.module.css", d from "./c.module.css"; }',
  '.[|a|] { animation-name: local(b), global(c); }',
  '.[|a|] { animation: 1s local(b), 1s global(c); }',
  '@keyframes :global(a) { from { color: red; } }',
  '.[|a-b|], .[|a|]:hover .[|a|] { color: red; }',
  ':local(.[|a|]) :global(.b) { color: red; }',
  '@media (width > 1px) {\n  .[|a|] {\n    .[|b|] & { color: red; }\n  }\n}',
];

const usages = [
  '<a href="https://example.com" className={styles.a} />',
  "import shared from './shared.module.css'; import styles from './a.module.css'; styles['a'];",
  'clsx(styles["a"], "b")',
];

/** Lints with the config in `README.md`. */
async function lint(rootDir: string): Promise<Linter.LintMessage[]> {
  const eslint = createESLint(rootDir, css.configs.recommended, plugin.configs.recommended);
  const results = await eslint.lintFiles(rootDir);
  return results.flatMap(({ messages }) => messages);
}

function addMarkers(text: string, messages: Linter.LintMessage[]): string {
  const lines = text.split('\n');
  for (const { line, column, endColumn } of messages.toReversed()) {
    const lineText = lines[line - 1]!;
    const name = lineText.slice(column - 1, endColumn! - 1);
    lines[line - 1] = `${lineText.slice(0, column - 1)}[|${name}|]${lineText.slice(endColumn! - 1)}`;
  }
  return lines.join('\n');
}

test.each(examples)('reports only the unused class names in %s', async (example) => {
  const text = example.replaceAll(/\[\||\|\]/gu, '');
  const iff = await createIFF({ 'src/a.module.css': text, 'src/a.tsx': '' });
  const messages = await lint(iff.rootDir);
  expect(messages.map(({ ruleId }) => ruleId)).toStrictEqual(
    messages.map(() => 'css-modules-kit/no-unused-class-names'),
  );
  expect(addMarkers(text, messages)).toBe(example);
});

test.each(usages)('stops reporting a class name after it is used by %s', async (usage) => {
  const iff = await createIFF({ 'src/a.module.css': '.a { color: red; }', 'src/a.tsx': '' });
  expect(await lint(iff.rootDir)).toHaveLength(1);
  await writeFile(iff.paths['src/a.tsx'], usage);
  expect(await lint(iff.rootDir)).toStrictEqual([]);
});
