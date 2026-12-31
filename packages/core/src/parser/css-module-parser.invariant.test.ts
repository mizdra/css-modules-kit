import { CssSyntaxError } from 'postcss';
import { describe, expect, test } from 'vite-plus/test';
import type { CSSModule, Position } from '../type.js';
import { findUsedTokenNames } from '../util.js';
import { parseCSSModule, type ParseCSSModuleOptions } from './css-module-parser.js';
import { parseCSS } from './css-parser.js';

const fileName = '/a.module.css';
const allOptions = { animation: true, dashedIdents: true, container: true, namedExports: true };

/**
 * An example for each syntax that the parser supports.
 * `[|` and `|]` enclose the names of tokens, the names of token references, and specifiers.
 */
const examples = [
  '.[|a|] , .[|b|]:hover > #[|c|] {}',
  '.[|a|]/*,.b*/ .[|c|] /*.d*/ , .[|e|] {}',
  ':local( .[|a|] , #[|b|] ) :global( .c ) .[|d|] {}',
  '.[|a|] { .[|b|] & {} &.[|c|] {} }',
  '. , # {}',
  '@value [|2a|]: red;',
  '@value [|a|] , [|b|] , [|c|] as [|d|] from "[|./b.module.css|]";',
  '@import "[|./b.module.css|]" layer(a);',
  '@import url( "[|./b.module.css|]" );',
  '@import url([|./b.module.css|]);',
  '@keyframes [|a|] {}',
  '@keyframes :global(a) {}',
  '.[|a|] { animation-name: [|b|] , none , local( [|c|] ) , global(d) , var( [|--e|] ); }',
  '.[|a|] { animation: 1s ease [|b|] , infinite [|c|] , var( [|--d|] ); }',
  '.[|a|] { composes: [|b|] [|c|] , [|d|] [|e|] from "[|./b.module.css|]" , f from global; }',
  '@property [|--a|] {}',
  '@custom-media [|--a|] (width > 1px);',
  '@media ( [|--a|] ) or (not ( [|--b|] )) {}',
  '.[|a|] { [|--b|]: var( [|--c|] , serif , var( [|--d|] from "[|./b.module.css|]" ) ); }',
  '.[|a|] { color: var( --b from global ); }',
  '@container style( [|--a|] : var( [|--b|] from "[|./b.module.css|]" ) ) {}',
  '.[|a|] { container-name: [|b|] [|c|] , none; container: [|d|] / size; }',
  '@container [|a|] (width > 1px) {}',
];

/** Renames the tokens. */
function renameTokens(example: string, getName: (index: number) => string): string {
  let index = 0;
  return example.replaceAll(/(?<=\[\|-*)\w+(?=\|\])/gu, () => getName(index++));
}

/** Transforms the parts that are neither enclosed by `[|` and `|]` nor strings nor scope pseudo-classes. */
function transformSyntax(example: string, transform: (part: string) => string): string {
  const parts = example.split(/(\[\|.*?\|\]|"|:(?:local|global))/u);
  return parts.map((part, i) => (i % 2 === 0 ? transform(part) : part)).join('');
}

/** An example for each diagnostic. `[|` and `|]` enclose the range of the diagnostic. */
const invalidExamples = [
  '.[|__proto__|] {}',
  '.[|default|] {}',
  '.[|\\31 a|] {}',
  '[|:local|] .a {}',
  '[|:global|] {}',
  ':local([|:global(.a)|]) {}',
  '[|@value;|]',
  '@value a, [||]from "./b.module.css";',
  '@keyframes [|:local(a)|] {}',
  '.a { animation-name: [|local()|]; }',
];

const variants: Record<string, (example: string) => string> = {
  '%s': (example) => example,
  '%s with the same non-ASCII name for all tokens': (example) => renameTokens(example, () => '😀'),
  '%s with names that contain the names after them': (example) =>
    renameTokens(example, (index) => `a${'-a'.repeat(9 - index)}`),
  // `/*` after `url(` is a part of the URL.
  '%s with comments': (example) => transformSyntax(example, (part) => part.replaceAll(/(?<!url\() /gu, ' /*/.x*/ ')),
  '%s in upper case': (example) => transformSyntax(example, (part) => part.toUpperCase()),
  '%s on several lines of an indented block': (example) =>
    `@layer {\r\n  ${transformSyntax(example, (part) => part.replaceAll(' ', '\r\n    '))}\r\n}`,
  '%s before a syntax error': (example) => `${example}\n.[|x|] {`,
};

interface Range {
  text: string;
  start: Position;
  end: Position;
}

function parse(text: string, options: Omit<ParseCSSModuleOptions, 'fileName'> = allOptions): CSSModule {
  return parseCSSModule(text, { fileName, ...options });
}

function parseMarkers(markedText: string): { text: string; ranges: Range[] } {
  let text = '';
  const ranges: Range[] = [];
  function getPosition(): Position {
    const lines = text.split('\n');
    return { line: lines.length, column: lines.at(-1)!.length + 1, offset: text.length };
  }
  for (const [i, part] of markedText.split(/\[\||\|\]/u).entries()) {
    const start = getPosition();
    text += part;
    if (i % 2 === 1) ranges.push({ text: part, start, end: getPosition() });
  }
  return { text, ranges };
}

function collectRanges({ localTokens, tokenImporters, tokenReferences }: CSSModule): Range[] {
  const references = tokenReferences.flatMap((reference) =>
    reference.type === 'local' ? reference : [...reference.entries, { name: reference.from, loc: reference.fromLoc }],
  );
  const imports = tokenImporters.flatMap((importer) => [
    { name: importer.from, loc: importer.fromLoc },
    ...(importer.type === 'named' ? importer.entries : []).flatMap(({ name, loc, localName, localLoc }) =>
      localLoc
        ? [
            { name, loc },
            { name: localName!, loc: localLoc },
          ]
        : { name, loc },
    ),
  ]);
  return [...localTokens, ...references, ...imports]
    .map(({ name, loc }) => ({ text: name, ...loc }))
    .toSorted((a, b) => a.start.offset - b.start.offset);
}

describe.each(Object.entries(variants))('collects names and their locations from %s', (_name, transform) => {
  test.each(examples)('%s', (example) => {
    const { text, ranges } = parseMarkers(transform(example));
    const cssModule = parse(text);
    expect(collectRanges(cssModule)).toStrictEqual(ranges);
    expect(cssModule.diagnostics).toStrictEqual([]);
  });
});

test.each(invalidExamples)('reports the range of a diagnostic in %s', (example) => {
  const { text, ranges } = parseMarkers(example);
  expect(
    parse(text).diagnostics.map(({ start: { line, column }, length }) => ({ line, column, length })),
  ).toStrictEqual(ranges.map(({ start: { line, column }, text: { length } }) => ({ line, column, length })));
});

test('suggests only the syntax that the parser supports', () => {
  const messages = invalidExamples.flatMap((example) => parse(parseMarkers(example).text).diagnostics);
  const suggestions = messages.flatMap(({ text }) => text.match(/Use `(.+)` instead/u)?.[1] ?? []);
  expect(suggestions).not.toHaveLength(0);
  for (const suggestion of suggestions) {
    const text = suggestion.replace('(...)', '(.a)').replace(/(?: \{\.\.\.\})?$/u, ' {}');
    expect(parse(text).diagnostics).toStrictEqual([]);
  }
});

test.each(examples)('collects each name in %s if only the option for its syntax is enabled', (example) => {
  const { text, ranges } = parseMarkers(example);
  const optionNames = Object.keys(allOptions) as (keyof typeof allOptions)[];
  const offsets = optionNames.flatMap((optionName) => {
    const noOptions = { animation: false, dashedIdents: false, container: false, namedExports: false };
    return collectRanges(parse(text, { ...noOptions, [optionName]: true })).map(({ start }) => start.offset);
  });
  expect(ranges.filter(({ start }) => !offsets.includes(start.offset))).toStrictEqual([]);
});

test.each(examples)('does not throw an error while a user is editing %s', (example) => {
  const { text } = parseMarkers(example);
  const offsets = Array.from(text.matchAll(/\b|(?<=\W)/gu), ({ index }) => index);
  for (const start of offsets) {
    for (const end of offsets.filter((offset) => offset > start)) {
      try {
        parse(text.slice(0, start) + text.slice(end));
      } catch (error) {
        // TODO: Remove this condition after https://github.com/mizdra/css-modules-kit/issues/474 is fixed.
        if (!(error instanceof CssSyntaxError)) throw error;
      }
    }
  }
});

// https://github.com/mizdra/css-modules-kit/issues/474
test.fails('does not throw an error for an invalid selector', () => {
  parse('.a: {}');
});

// https://github.com/mizdra/css-modules-kit/issues/439
test.fails('finds the same references as the parser when `animation` is `false`', () => {
  const text = '.a { animation-name: b; }';
  const { tokenReferences } = parseCSSModule(text, {
    fileName,
    animation: false,
    dashedIdents: true,
    container: true,
    namedExports: false,
  });
  expect(findUsedTokenNames('', parseCSS(text, fileName)).size).toBe(tokenReferences.length);
});
