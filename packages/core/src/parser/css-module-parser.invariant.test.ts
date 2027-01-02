import { CssSyntaxError } from 'postcss';
import { describe, expect, test } from 'vite-plus/test';
import type { CSSModule, Location, Position } from '../type.js';
import { findUsedTokenNames } from '../util.js';
import { parseCSSModule, type ParseCSSModuleOptions } from './css-module-parser.js';
import { parseCSS } from './css-parser.js';

const fileName = '/a.module.css';
const allOptions = { animation: true, dashedIdents: true, container: true, namedExports: true };
const noOptions = { animation: false, dashedIdents: false, container: false, namedExports: false };

/**
 * An example for each syntax that the parser always supports.
 * `{|` and `|}` enclose the names of token references. `[|` and `|]` enclose the other names and specifiers.
 */
const standardExamples = [
  '.[|a|] , .[|b|]:hover > #[|c|] {}',
  '.[|a|]/*,.b*/ .[|c|] /*.d*/ , .[|e|] {}',
  ':local( .[|a|] , #[|b|] ) :global( .c ) .[|d|] {}',
  '.[|a|] { .[|b|] & {} &.[|c|] {} }',
  '@layer { .[|a|] {} }',
  '. , # {}',
  '@value [|2a|]: red;',
  '@value [|a|] , [|b|] , [|c|] as [|d|] from "[|./b.module.css|]";',
  '@import "[|./b.module.css|]" layer(a);',
  '@import url( "[|./b.module.css|]" );',
  '@import url([|./b.module.css|]);',
  '.[|a|] { composes: {|b|} {|c|} , {|d|} {|e|} from "[|./b.module.css|]" , f from global; }',
];

/** An example for each syntax that the parser supports only if an option is enabled. */
const optionalExamples = [
  '@keyframes [|a|] {}',
  '@keyframes :global(a) {}',
  '.[|a|] { animation-name: {|b|} , none , local( {|c|} ) , global(d) , var( {|--e|} ); }',
  '.[|a|] { animation: 1s ease {|b|} , infinite {|c|} , var( {|--d|} ); }',
  '@property [|--a|] {}',
  '@custom-media [|--a|] (width > 1px);',
  '@media ( {|--a|} ) or (not ( {|--b|} )) {}',
  '.[|a|] { [|--b|]: var( {|--c|} , serif , var( {|--d|} from "[|./b.module.css|]" ) ); }',
  '.[|a|] { color: var( --b from global ); }',
  '.[|a|] { anchor-name: [|--b|]; position-anchor: {|--c|}; top: anchor( {|--d|} top); }',
  '.[|a|] { top: env( {|--b|} , var( {|--c|} ) ); }',
  '@container style( {|--a|} : var( {|--b|} from "[|./b.module.css|]" ) ) {}',
  '.[|a|] { container-name: [|b|] [|c|]; container-name: none; container: [|d|] / size; }',
  '@container {|a|} (width > 1px) {}',
];

const examples = [...standardExamples, ...optionalExamples];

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
  '%s with the same keyword for all tokens': (example) => renameTokens(example, () => 'from'),
  '%s with names that contain the names after them': (example) =>
    renameTokens(example, (index) => `a${'-a'.repeat(9 - index)}`),
  // `/*` after `url(` is a part of the URL.
  '%s with comments': (example) => transformSyntax(example, (part) => part.replaceAll(/(?<!url\() /gu, ' /*/.x*/ ')),
  '%s in upper case': (example) => transformSyntax(example, (part) => part.toUpperCase()),
  '%s on several indented lines': (example) =>
    `\r\n  ${transformSyntax(example, (part) => part.replaceAll(' ', '\r\n    '))}\r\n`,
  '%s before a syntax error': (example) => `${example}\n.[|x|] {`,
};

function renameTokens(example: string, getName: (index: number) => string): string {
  let index = 0;
  return example.replaceAll(/(?<=[[{]\|-*)\w+(?=\|[\]}])/gu, () => getName(index++));
}

/** Transforms the parts that are neither enclosed by the markers nor strings nor scope pseudo-classes. */
function transformSyntax(example: string, transform: (part: string) => string): string {
  const parts = example.split(/([[{]\|.*?\|[\]}]|"|:(?:local|global))/u);
  return parts.map((part, i) => (i % 2 === 0 ? transform(part) : part)).join('');
}

function removeMarkers(example: string): string {
  return example.replaceAll(/[[{]\||\|[\]}]/gu, '');
}

function parse(text: string, options: Omit<ParseCSSModuleOptions, 'fileName'> = allOptions): CSSModule {
  return parseCSSModule(text, { fileName, ...options });
}

function collectNames({
  localTokens,
  tokenImporters,
  tokenReferences,
}: CSSModule): { name: string; loc: Location; isReference: boolean }[] {
  const importedTokens = tokenImporters.flatMap((importer) => (importer.type === 'named' ? importer.entries : []));
  const externalReferences = tokenReferences.filter((reference) => reference.type === 'external');
  const references = tokenReferences.flatMap((reference) =>
    reference.type === 'local' ? reference : reference.entries,
  );
  return [
    ...localTokens,
    ...importedTokens,
    ...importedTokens.flatMap(({ localName, localLoc }) => (localLoc ? { name: localName!, loc: localLoc } : [])),
    ...[...tokenImporters, ...externalReferences].map(({ from, fromLoc }) => ({ name: from, loc: fromLoc })),
    ...references.map((reference) => ({ ...reference, isReference: true })),
  ].map((name) => ({ isReference: false, ...name }));
}

function getPosition(text: string, offset: number): Position {
  const lines = text.slice(0, offset).split('\n');
  return { line: lines.length, column: lines.at(-1)!.length + 1, offset };
}

/** Encloses the names in `cssModule` with the same markers as the examples. */
function addMarkers(text: string, cssModule: CSSModule): string {
  let markedText = text;
  const names = collectNames(cssModule).toSorted((a, b) => b.loc.start.offset - a.loc.start.offset);
  for (const { name, loc, isReference } of names) {
    const [start, end] = [loc.start.offset, loc.end.offset];
    expect(loc).toStrictEqual({ start: getPosition(text, start), end: getPosition(text, end) });
    const markedName = isReference ? `{|${name}|}` : `[|${name}|]`;
    markedText = markedText.slice(0, start) + markedName + markedText.slice(end);
  }
  return markedText;
}

describe.each(Object.entries(variants))('collects names and their locations from %s', (_name, transform) => {
  test.each(examples)('%s', (example) => {
    const markedText = transform(example);
    const text = removeMarkers(markedText);
    const cssModule = parse(text);
    expect(addMarkers(text, cssModule)).toBe(markedText);
    expect(cssModule.diagnostics).toStrictEqual([]);
  });
});

test.each(optionalExamples)('collects each name in %s if only the option for its syntax is enabled', (example) => {
  const text = removeMarkers(example);
  const getNames = (options: typeof allOptions) => collectNames(parse(text, options)).map(({ name }) => name);
  const names = Object.keys(allOptions).flatMap((optionName) => getNames({ ...noOptions, [optionName]: true }));
  expect(new Set(names)).toStrictEqual(new Set(getNames(allOptions)));
});

test.each(optionalExamples)('collects only the class names in %s if all options are disabled', (example) => {
  const text = removeMarkers(example);
  const expected = example.replaceAll(/(?<!\.)[[{]\|(.*?)\|[\]}]/gu, '$1');
  expect(addMarkers(text, parse(text, noOptions))).toBe(expected);
});

test.each(invalidExamples)('reports the range of a diagnostic in %s', (example) => {
  const text = removeMarkers(example);
  const markedTexts = parse(text).diagnostics.map(({ start, length }) => {
    const [startOffset, endOffset] = [start.column - 1, start.column - 1 + length];
    return `${text.slice(0, startOffset)}[|${text.slice(startOffset, endOffset)}|]${text.slice(endOffset)}`;
  });
  expect(markedTexts).toStrictEqual([example]);
});

test('suggests only the syntax that the parser supports', () => {
  const messages = invalidExamples.flatMap((example) => parse(removeMarkers(example)).diagnostics);
  const suggestions = messages.flatMap(({ text }) => text.match(/Use `(.+)` instead/u)?.[1] ?? []);
  expect(suggestions).not.toHaveLength(0);
  for (const suggestion of suggestions) {
    const text = suggestion.replace('(...)', '(.a)').replace(/(?: \{\.\.\.\})?$/u, ' {}');
    expect(parse(text).diagnostics).toStrictEqual([]);
  }
});

test.each(examples)('does not throw an error while a user is editing %s', (example) => {
  const text = removeMarkers(example);
  const offsets = Array.from(text.matchAll(/\b|(?<=\W)/gu), ({ index }) => index);
  for (const start of offsets) {
    for (const end of offsets.filter((offset) => offset > start)) {
      const editedText = text.slice(0, start) + text.slice(end);
      try {
        parse(editedText);
      } catch (error) {
        // TODO: Remove this condition after https://github.com/mizdra/css-modules-kit/issues/474 is fixed.
        if (!(error instanceof CssSyntaxError)) throw new Error(editedText, { cause: error });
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
  const usedTokenNames = findUsedTokenNames('', parseCSS(text, fileName));
  expect(usedTokenNames.size).toBe(parse(text, noOptions).tokenReferences.length);
});
