import type { AtRule } from 'postcss';
import postcssValueParser from 'postcss-value-parser';
import type { Location } from '../type.js';
import { parseValue } from './util.js';

interface ParsedAtImport {
  from: string;
  fromLoc: Location;
}

/**
 * Parse the `@import` rule.
 * @param atImport The `@import` rule to parse.
 * @returns The specifier of the imported file.
 */
export function parseImportAtRule(atImport: AtRule): ParsedAtImport | undefined {
  const firstNode = parseValue(atImport)[0];
  if (firstNode === undefined) return undefined;
  if (firstNode.type === 'string') return convertParsedAtImport(atImport, firstNode);
  if (firstNode.type === 'function' && firstNode.value.toLowerCase() === 'url') {
    const specifierNode = firstNode.nodes[0];
    if (specifierNode === undefined) return undefined;
    if (specifierNode.type === 'string') return convertParsedAtImport(atImport, specifierNode);
    // postcss-value-parser splits an unquoted URL into several nodes when the function name is not written in lower case.
    return convertParsedAtImport(atImport, {
      type: 'word',
      value: postcssValueParser.stringify(firstNode.nodes),
      sourceIndex: specifierNode.sourceIndex,
    });
  }
  return undefined;
}

function convertParsedAtImport(
  atImport: AtRule,
  node: Pick<postcssValueParser.StringNode | postcssValueParser.WordNode, 'type' | 'value' | 'sourceIndex'>,
): ParsedAtImport {
  // The length of the `@import  ` part in `@import  '...'`
  const baseLength = 7 + (atImport.raws.afterName?.length ?? 0);
  // For string nodes, skip the leading quote to point at the specifier itself.
  const startIndex = baseLength + node.sourceIndex + (node.type === 'string' ? 1 : 0);
  return {
    from: node.value,
    fromLoc: {
      start: atImport.positionBy({ index: startIndex }),
      end: atImport.positionBy({ index: startIndex + node.value.length }),
    },
  };
}
