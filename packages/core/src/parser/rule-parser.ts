import type { Rule } from 'postcss';
import selectorParser from 'postcss-selector-parser';
import type { DiagnosticPosition, DiagnosticWithDetachedLocation, Location } from '../type.js';

/**
 * Stringify the node as written in the source, without the whitespace before and after it.
 *
 * `node.toString()` contains the whitespace next to `,`, `(` and `)`.
 * For example, the first class selector of `.a , .b` is stringified as `".a "`, and the second one as `" .b"`.
 */
function stringifyWithoutSpaces(node: selectorParser.Node): string {
  const str = node.toString();
  return str.slice(node.rawSpaceBefore.length, str.length - node.rawSpaceAfter.length);
}

function calcDiagnosticsLocationForSelectorParserNode(
  rule: Rule,
  node: selectorParser.Node,
): { start: DiagnosticPosition; length: number } {
  const start = rule.positionBy({ index: node.sourceIndex });
  const length = stringifyWithoutSpaces(node).length;
  return { start, length };
}

type ClassOrIdNode = selectorParser.ClassName | selectorParser.Identifier;

interface CollectResult {
  nodes: ClassOrIdNode[];
  diagnostics: DiagnosticWithDetachedLocation[];
}

function flatCollectResults(results: CollectResult[]): CollectResult {
  const nodes: ClassOrIdNode[] = [];
  const diagnostics: DiagnosticWithDetachedLocation[] = [];
  for (const result of results) {
    nodes.push(...result.nodes);
    diagnostics.push(...result.diagnostics);
  }
  return { nodes, diagnostics };
}

/**
 * Collect local class selectors and local ID selectors from the AST.
 * This function is based on the behavior of postcss-modules-local-by-default.
 *
 * @see https://github.com/css-modules/postcss-modules-local-by-default/blob/38119276608ef14821797cfc0242b3c7dead69af/src/index.js
 * @see https://github.com/css-modules/postcss-modules-local-by-default/blob/38119276608ef14821797cfc0242b3c7dead69af/test/index.test.js
 * @example `.local1 :global(.global1) #local2 :local(.local3)` => `[".local1", "#local2", ".local3"]`
 */
function collectLocalClassAndIdSelectors(rule: Rule, root: selectorParser.Root): CollectResult {
  return visitNode(root, undefined);

  function visitNode(node: selectorParser.Node, wrappedBy: ':local(...)' | ':global(...)' | undefined): CollectResult {
    if (selectorParser.isClassName(node) || selectorParser.isIdentifier(node)) {
      switch (wrappedBy) {
        // If the selector is wrapped by `:local(...)` or `:global(...)`,
        // the scope is determined by the wrapper.
        case ':local(...)':
          return { nodes: [node], diagnostics: [] };
        case ':global(...)':
          return { nodes: [], diagnostics: [] };
        // If the selector is not wrapped by `:local(...)` or `:global(...)`,
        // the scope is determined by the mode.
        default:
          // Mode is customizable in css-loader, but we don't support it for simplicity. We fix the mode to 'local'.
          return { nodes: [node], diagnostics: [] };
      }
    } else if (selectorParser.isPseudo(node) && (node.value === ':local' || node.value === ':global')) {
      if (node.nodes.length === 0) {
        // `node` is `:local` or `:global` (without any arguments)
        // We don't support `:local` and `:global` (without any arguments) because they are complex.
        const diagnostic: DiagnosticWithDetachedLocation = {
          ...calcDiagnosticsLocationForSelectorParserNode(rule, node),
          text: `css-modules-kit does not support \`${node.value}\`. Use \`${node.value}(...)\` instead.`,
          category: 'error',
        };
        return { nodes: [], diagnostics: [diagnostic] };
      } else {
        // `node` is `:local(...)` or `:global(...)` (with arguments)
        if (wrappedBy !== undefined) {
          const diagnostic: DiagnosticWithDetachedLocation = {
            ...calcDiagnosticsLocationForSelectorParserNode(rule, node),
            text: `A \`${node.value}(...)\` is not allowed inside of \`${wrappedBy}\`.`,
            category: 'error',
          };
          return { nodes: [], diagnostics: [diagnostic] };
        }
        return flatCollectResults(
          node.nodes.map((child) => visitNode(child, node.value === ':local' ? ':local(...)' : ':global(...)')),
        );
      }
    } else if (selectorParser.isContainer(node)) {
      return flatCollectResults(node.nodes.map((child) => visitNode(child, wrappedBy)));
    }
    return { nodes: [], diagnostics: [] };
  }
}

interface ClassSelector {
  /** The class name. It does not include the leading dot. */
  name: string;
  /**
   * The location of the class selector.
   * @example `.a {}` has `loc` as `{ start: { line: 1, column: 2, offset: 1 }, end: { line: 1, column: 3, offset: 2 } }`.
   */
  loc: Location;
  /**
   * The location of the declaration of the token in the source file.
   * @example `.a {}` has `declarationLoc` as `{ start: { line: 1, column: 1, offset: 0 }, end: { line: 1, column: 6, offset: 5 } }`.
   */
  declarationLoc: Location;
}

interface IdSelector {
  /** The ID. It does not include the leading `#`. */
  name: string;
  /**
   * The location of the ID selector.
   * @example `#a {}` has `loc` as `{ start: { line: 1, column: 2, offset: 1 }, end: { line: 1, column: 3, offset: 2 } }`.
   */
  loc: Location;
  /**
   * The location of the declaration of the token in the source file.
   * @example `#a {}` has `declarationLoc` as `{ start: { line: 1, column: 1, offset: 0 }, end: { line: 1, column: 6, offset: 5 } }`.
   */
  declarationLoc: Location;
}

interface ParseRuleResult {
  classSelectors: ClassSelector[];
  idSelectors: IdSelector[];
  diagnostics: DiagnosticWithDetachedLocation[];
}

function convertNodeToSelector(rule: Rule, node: ClassOrIdNode): ClassSelector | IdSelector {
  // If `rule` is `.a, .b { color: red; }` and `node` is `.b`,
  // `rule.source` is `{ start: { line: 1, column: 1 }, end: { line: 1, column: 22 } }`
  // And `node.source` is `{ start: { line: 1, column: 5 }, end: { line: 1, column: 6 } }`.
  const start = {
    line: rule.source!.start!.line + node.source!.start!.line - 1,
    column: rule.source!.start!.column + node.source!.start!.column,
    offset: rule.source!.start!.offset + node.sourceIndex + 1,
  };
  /**
   * When there is a selector like `.\31 backslash`, `node.value` becomes `"1backslash"`.
   * In other words, it is the string after escape sequences have been interpreted.
   * However, here we need the raw string as written in the CSS source code.
   * So we stringify `node`, which returns the raw string with the leading `.` or `#` like `".\31 backslash"`.
   */
  const rawName = stringifyWithoutSpaces(node).slice(1);
  const end = {
    // The end line is always the same as the start line, as class and ID selectors cannot break in the middle.
    line: start.line,
    column: start.column + rawName.length,
    offset: start.offset + rawName.length,
  };
  return {
    name: rawName,
    loc: { start, end },
    declarationLoc: { start: rule.source!.start!, end: rule.positionBy({ index: rule.toString().length }) },
  };
}

/**
 * Parse a rule and collect local class selectors and local ID selectors.
 */
export function parseRule(rule: Rule): ParseRuleResult {
  const root = selectorParser().astSync(rule);
  const { nodes, diagnostics } = collectLocalClassAndIdSelectors(rule, root);
  return {
    classSelectors: nodes
      .filter((node) => selectorParser.isClassName(node))
      .map((node) => convertNodeToSelector(rule, node)),
    idSelectors: nodes
      .filter((node) => selectorParser.isIdentifier(node))
      .map((node) => convertNodeToSelector(rule, node)),
    diagnostics,
  };
}
