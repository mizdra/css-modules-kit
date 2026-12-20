import dedent from 'dedent';
import { expect, test } from 'vite-plus/test';
import type { ContentMapperOptions } from './options.js';
import { renderTransformOutput } from './test/render.js';
import { transformCSS } from './transformer.js';

const defaultOptions: ContentMapperOptions = { animation: true, dashedIdents: false, container: false };

function run(source: string, options: Partial<ContentMapperOptions> = {}): string {
  return renderTransformOutput(source, transformCSS('/test/a.module.css', source, { ...defaultOptions, ...options }));
}

test('generates an empty styles object when the CSS module has no tokens', () => {
  expect(run('')).toMatchInlineSnapshot(`
    "=== source ===

    ¦ #0

    === generated ===
    declare const styles: {};
                  ^^^^^^ #0 Atom(Definition)
    export default styles;
    "
  `);
});

test('generates a declaration for each occurrence of a local token', () => {
  const source = dedent`
    .a_1 { color: red; }
    .a_2 { color: red; }
    .a_2 { color: red; }
  `;
  expect(run(source)).toMatchInlineSnapshot(`
    "=== source ===
    .a_1 { color: red; }
     ^^^ #0
     ^^^ #4
    ¦ #3
    .a_2 { color: red; }
     ^^^ #1
     ^^^ #5
    .a_2 { color: red; }
     ^^^ #2
     ^^^ #6

    === generated ===
    interface Styles { readonly 'a_1': string }
                                ^^^^^ #0 Atom(Definition|References|DocumentHighlights)
    interface Styles { readonly 'a_2': string }
                                ^^^^^ #1 Atom(Definition|References|DocumentHighlights)
    interface Styles { readonly 'a_2': string }
                                ^^^^^ #2 Atom(Definition|References|DocumentHighlights)
    declare const styles: Styles;
                  ^^^^^^ #3 Atom(Definition)
    styles['a_1'];
            ^^^ #4 Verbatim(Rename)
    styles['a_2'];
            ^^^ #5 Verbatim(Rename)
    styles['a_2'];
            ^^^ #6 Verbatim(Rename)
    export default styles;
    "
  `);
});

test('omits token importers and token references', () => {
  const source = dedent`
    @import './b.module.css';
    @value b_1 from './b.module.css';
    .a_1 {
      composes: a_2;
      composes: b_2 from './b.module.css';
    }
  `;
  expect(run(source)).toMatchInlineSnapshot(`
    "=== source ===
    @import './b.module.css';
    ¦ #1
    @value b_1 from './b.module.css';
    .a_1 {
     ^^^ #0
     ^^^ #2
      composes: a_2;
      composes: b_2 from './b.module.css';
    }

    === generated ===
    interface Styles { readonly 'a_1': string }
                                ^^^^^ #0 Atom(Definition|References|DocumentHighlights)
    declare const styles: Styles;
                  ^^^^^^ #1 Atom(Definition)
    styles['a_1'];
            ^^^ #2 Verbatim(Rename)
    export default styles;
    "
  `);
});

test('omits tokens whose name fails validateTokenName', () => {
  expect(run(`.__proto__ { color: red; }`)).toMatchInlineSnapshot(`
    "=== source ===
    .__proto__ { color: red; }
     ^^^^^^^^^ diag#0
    ¦ #0

    === generated ===
    declare const styles: {};
                  ^^^^^^ #0 Atom(Definition)
    export default styles;


    === diagnostics ===
    diag#0: \`__proto__\` is not allowed as names."
  `);
});

test('converts parse diagnostics into mapper diagnostics', () => {
  const source = dedent`
    .a_1 { color: red; }
    @value;
  `;
  expect(run(source)).toMatchInlineSnapshot(`
    "=== source ===
    .a_1 { color: red; }
     ^^^ #0
     ^^^ #2
    ¦ #1
    @value;
    ^^^^^^^ diag#0

    === generated ===
    interface Styles { readonly 'a_1': string }
                                ^^^^^ #0 Atom(Definition|References|DocumentHighlights)
    declare const styles: Styles;
                  ^^^^^^ #1 Atom(Definition)
    styles['a_1'];
            ^^^ #2 Verbatim(Rename)
    export default styles;


    === diagnostics ===
    diag#0: \`@value\` is a invalid syntax."
  `);
});

test('generates declarations for the tokens that the options enable', () => {
  const source = dedent`
    @keyframes a_1 {}
    .a_2 { --a_3: red; container-name: a_4; }
  `;
  expect(run(source, { animation: false, dashedIdents: true, container: true })).toMatchInlineSnapshot(`
    "=== source ===
    @keyframes a_1 {}
    ¦ #3
    .a_2 { --a_3: red; container-name: a_4; }
                                       ^^^ #2
                                       ^^^ #6
           ^^^^^ #1
           ^^^^^ #5
     ^^^ #0
     ^^^ #4

    === generated ===
    interface Styles { readonly 'a_2': string }
                                ^^^^^ #0 Atom(Definition|References|DocumentHighlights)
    interface Styles { readonly '--a_3': string }
                                ^^^^^^^ #1 Atom(Definition|References|DocumentHighlights)
    interface Styles { readonly 'a_4': string }
                                ^^^^^ #2 Atom(Definition|References|DocumentHighlights)
    declare const styles: Styles;
                  ^^^^^^ #3 Atom(Definition)
    styles['a_2'];
            ^^^ #4 Verbatim(Rename)
    styles['--a_3'];
            ^^^^^ #5 Verbatim(Rename)
    styles['a_4'];
            ^^^ #6 Verbatim(Rename)
    export default styles;
    "
  `);
});

test('generates an empty module for a non-module CSS file', () => {
  expect(transformCSS('/test/global.css', `* { margin: 0; }`, defaultOptions)).toStrictEqual({
    text: 'export {};\n',
    mappings: [],
    diagnostics: [],
  });
});
