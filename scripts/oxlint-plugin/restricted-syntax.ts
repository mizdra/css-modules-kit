import type { RestrictedSyntax } from './index.js';

export const restrictedSyntaxInSource: RestrictedSyntax[] = [
  {
    selector:
      "CallExpression[callee.name=/^(parse|safeParser)$/] > ObjectExpression:not(:has(Property[key.name='map'][value.value=false]))",
    message: 'Pass `map: false`. Otherwise, PostCSS throws an error for a source map comment that it cannot load.',
  },
  {
    selector: "CallExpression[callee.name='safeParser']:not(CatchClause CallExpression)",
    message: 'postcss-safe-parser returns a different result for valid CSS. Use it only after `parse` throws an error.',
  },
  {
    selector:
      'Literal[regex.flags=/[gy]/]:not(CallExpression[callee.property.name=/^(matchAll|replace|replaceAll|split)$/] > Literal)',
    message:
      '`exec` and `test` of a RegExp with the `g` or `y` flag start from `lastIndex` of the previous call. Pass the RegExp directly to `matchAll` or `replaceAll`.',
  },
  {
    selector: "CallExpression[callee.property.name='resolveModuleName'][arguments.2.type='ObjectExpression']",
    message: 'Pass the original compiler options. TypeScript also reads the options that are not listed here.',
  },
  {
    selector:
      "SpreadElement:matches([argument.callee.name='getCompilationSettings'], [argument.callee.property.name='getCompilationSettings'])",
    message: 'A copy does not have the non-enumerable properties such as `configFile`. Use `Proxy`.',
  },
  {
    selector:
      "FunctionDeclaration[returnType.typeAnnotation.objectType.typeName.right.name='LanguageService'] > BlockStatement > ReturnStatement > :function:not([params.0.type='RestElement'])",
    message: 'Take `...args` and pass it to the original method. TypeScript adds parameters in minor versions.',
  },
];

export const restrictedSyntaxInParser: RestrictedSyntax[] = [
  {
    selector:
      'BinaryExpression[right.value=/^-?[a-z]/]:matches([left.name=/^(name|prop|unit|value)$/], [left.property.name=/^(name|prop|unit|value)$/])',
    message: 'CSS keywords are case-insensitive. Call `.toLowerCase()` before comparing.',
  },
];

export const restrictedSyntaxInViteConfig: RestrictedSyntax[] = [
  {
    selector:
      "Property[key.name='projects'] > ArrayExpression > ObjectExpression:not(:has(> Property[key.name='extends'][value.value=true]))",
    message: 'Set `extends: true`. Otherwise, the project does not inherit the root options such as `testTimeout`.',
  },
];
