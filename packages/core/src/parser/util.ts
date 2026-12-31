import type { AtRule, Declaration } from 'postcss';
import postcssValueParser from 'postcss-value-parser';
import type { Location } from '../type.js';

/**
 * Parse the value of a declaration or the params of an at-rule as written in the source, so that `sourceIndex` of the
 * nodes is an index into the source. Comments are parsed as spaces.
 */
export function parseValue(node: AtRule | Declaration): postcssValueParser.Node[] {
  const [value, raw] = node.type === 'decl' ? [node.value, node.raws.value] : [node.params, node.raws.params];
  // When a value contains comments and PostCSS removes them from `value`, PostCSS sets `raw` to keep the original.
  // `raw` may be outdated in stylelint-plugin, because other Stylelint rules may rewrite only `value` with `--fix`.
  const text = (raw?.value === value ? raw.raw : value).replaceAll(
    // Matches strings, unquoted URLs and comments. `/*` in strings and URLs is not a comment.
    // postcss-value-parser cannot be used to find comments because it treats `/*/` as a whole comment.
    /"(?:\\[^]|[^"\\])*"|'(?:\\[^]|[^'\\])*'|url\((?!\s*["'])(?:\\[^]|[^)\\])*\)|\/\*[^]*?(?:\*\/|$)/giu,
    (match) => (match.startsWith('/*') ? ' '.repeat(match.length) : match),
  );
  return postcssValueParser(text).nodes;
}

/**
 * Calculate the location of a range in the value of a declaration.
 * @param sourceIndex The index of the range in the declaration value.
 * @param length The length of the range.
 */
export function calcDeclValueLoc(decl: Declaration, sourceIndex: number, length: number): Location {
  const baseLength = decl.prop.length + decl.raws.between!.length;
  const startIndex = baseLength + sourceIndex;
  return {
    start: decl.positionBy({ index: startIndex }),
    end: decl.positionBy({ index: startIndex + length }),
  };
}

// A valid CSS identifier, including `<dashed-ident>`. Excludes `<time>` (`3s`), `<number>` (`2`),
// and other non-ident words. We don't validate `hex digits`, because it is the job of linters.
export const VALID_IDENT_RE =
  /^-?([a-zA-Z\u0080-\u{10FFFF}_]|(\\[^\r\n\f])|-(?![0-9]))((\\[^\r\n\f])|[a-zA-Z\u0080-\u{10FFFF}_0-9-])*$/u;
