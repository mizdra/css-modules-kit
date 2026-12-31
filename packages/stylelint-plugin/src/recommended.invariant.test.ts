import { writeFile } from 'node:fs/promises';
import stylelint from 'stylelint';
import { expect, test } from 'vite-plus/test';
import plugins from './index.js';
import recommendedConfig from './recommended.js';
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

/** The recommended config and the rules of Stylelint that report unknown syntax. */
const configWithSyntaxRules: stylelint.Config = {
  ...recommendedConfig,
  rules: {
    'at-rule-no-unknown': true,
    'at-rule-prelude-no-invalid': true,
    'declaration-property-value-no-unknown': true,
    'property-no-unknown': true,
    ...recommendedConfig.rules,
  },
};

async function lint(rootDir: string, config: stylelint.Config): Promise<stylelint.Warning[]> {
  const { results } = await stylelint.lint({
    config: { ...config, plugins },
    files: ['**/*.module.css'],
    cwd: rootDir,
  });
  return results.flatMap(({ warnings }) => warnings);
}

function addMarkers(text: string, warnings: stylelint.Warning[]): string {
  const lines = text.split('\n');
  for (const { line, column, endColumn } of warnings.toReversed()) {
    const lineText = lines[line - 1]!;
    const name = lineText.slice(column - 1, endColumn! - 1);
    lines[line - 1] = `${lineText.slice(0, column - 1)}[|${name}|]${lineText.slice(endColumn! - 1)}`;
  }
  return lines.join('\n');
}

test.each(examples)('reports only the unused class names in %s', async (example) => {
  const text = example.replaceAll(/\[\||\|\]/gu, '');
  const iff = await createIFF({ 'src/a.module.css': text, 'src/a.tsx': '' });
  const warnings = await lint(iff.rootDir, configWithSyntaxRules);
  expect(warnings.map(({ rule }) => rule)).toStrictEqual(warnings.map(() => 'css-modules-kit/no-unused-class-names'));
  expect(addMarkers(text, warnings)).toBe(example);
});

test.each(usages)('stops reporting a class name after it is used by %s', async (usage) => {
  const iff = await createIFF({ 'src/a.module.css': '.a { color: red; }', 'src/a.tsx': '' });
  expect(await lint(iff.rootDir, recommendedConfig)).toHaveLength(1);
  await writeFile(iff.paths['src/a.tsx'], usage);
  expect(await lint(iff.rootDir, recommendedConfig)).toStrictEqual([]);
});
