import type { Root } from 'postcss';
import { CssSyntaxError, parse } from 'postcss';
import safeParser from 'postcss-safe-parser';

/**
 * Parse CSS text. Even if the text contains CSS syntax errors, it is parsed as much as possible.
 */
export function parseCSS(text: string, fileName: string): Root {
  try {
    return parse(text, { from: fileName, map: false });
  } catch (e) {
    if (!(e instanceof CssSyntaxError)) throw e;
    // postcss-safe-parser is used only for texts with syntax errors because it also changes the result for valid CSS.
    // For example, it splits `--a: { b: c }` into two declarations.
    // This bug (https://github.com/postcss/postcss-safe-parser/issues/51) is fixed upstream, but the fix is not released yet.
    // After it is released, postcss-safe-parser can be used for all texts.
    // `as Root` works around the types of postcss-safe-parser, which declare the return type as
    // `Document | Root` although it always returns `Root`.
    return safeParser(text, { from: fileName, map: false }) as Root;
  }
}
