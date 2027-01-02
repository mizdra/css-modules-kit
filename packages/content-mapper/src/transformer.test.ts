import dedent from 'dedent';
import { expect, test } from 'vite-plus/test';
import type { ContentMapperOptions } from './options.js';
import { renderTransformOutput } from './test/render.js';
import { transformCSS } from './transformer.js';

const defaultOptions: ContentMapperOptions = { animation: true, dashedIdents: false, container: false };

function run(source: string, options: Partial<ContentMapperOptions> = {}): string {
  return renderTransformOutput(source, transformCSS('/test/a.module.css', source, { ...defaultOptions, ...options }));
}

test('generates a module with no tokens for an empty CSS module', () => {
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

test('generates code for local tokens', () => {
  const source = dedent`
    .a_1 { color: red; }
    .a_2 { color: red; }
    .a_2 { color: red; }
  `;
  expect(run(source)).toMatchInlineSnapshot(`
    "=== source ===
    .a_1 { color: red; }
     ^^^ #1
     ^^^ #2
    ¦ #0
    .a_2 { color: red; }
     ^^^ #3
     ^^^ #4
    .a_2 { color: red; }
     ^^^ #5
     ^^^ #6

    === generated ===
    declare const styles: Styles;
                  ^^^^^^ #0 Atom(Definition)
    interface Styles { readonly 'a_1': string }
                                ^^^^^ #1 Atom(Definition|References|DocumentHighlights)
    styles['a_1'];
            ^^^ #2 Verbatim(Rename)
    interface Styles { readonly 'a_2': string }
                                ^^^^^ #3 Atom(Definition|References|DocumentHighlights)
    styles['a_2'];
            ^^^ #4 Verbatim(Rename)
    interface Styles { readonly 'a_2': string }
                                ^^^^^ #5 Atom(Definition|References|DocumentHighlights)
    styles['a_2'];
            ^^^ #6 Verbatim(Rename)
    export default styles;
    "
  `);
});

test('does not generate code for tokens with invalid names', () => {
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

test('generates code for local token references', () => {
  const source = dedent`
    @keyframes a_1 {}
    .a_2 { animation-name: a_1; }
    .a_2 { animation-name: a_1; }
  `;
  expect(run(source)).toMatchInlineSnapshot(`
    "=== source ===
    @keyframes a_1 {}
               ^^^ #1
               ^^^ #2
    ¦ #0
    .a_2 { animation-name: a_1; }
                              ¦ #7
                           ¦ #5
                           ^^^ #6
     ^^^ #3
     ^^^ #4
    .a_2 { animation-name: a_1; }
                              ¦ #12
                           ¦ #10
                           ^^^ #11
     ^^^ #8
     ^^^ #9

    === generated ===
    declare const styles: Styles;
                  ^^^^^^ #0 Atom(Definition)
    interface Styles { readonly 'a_1': string }
                                ^^^^^ #1 Atom(Definition|References|DocumentHighlights)
    styles['a_1'];
            ^^^ #2 Verbatim(Rename)
    interface Styles { readonly 'a_2': string }
                                ^^^^^ #3 Atom(Definition|References|DocumentHighlights)
    styles['a_2'];
            ^^^ #4 Verbatim(Rename)
    styles['a_1'];
                 ¦ #7 Atom()
            ^^^ #6 Verbatim(Definition|References|DocumentHighlights|Rename)
    ¦ #5 Atom()
    interface Styles { readonly 'a_2': string }
                                ^^^^^ #8 Atom(Definition|References|DocumentHighlights)
    styles['a_2'];
            ^^^ #9 Verbatim(Rename)
    styles['a_1'];
                 ¦ #12 Atom()
            ^^^ #11 Verbatim(Definition|References|DocumentHighlights|Rename)
    ¦ #10 Atom()
    export default styles;
    "
  `);
});

test('does not generate code for token references with invalid names', () => {
  expect(run(`.a_1 { animation-name: __proto__; }`)).toMatchInlineSnapshot(`
    "=== source ===
    .a_1 { animation-name: __proto__; }
     ^^^ #1
     ^^^ #2
    ¦ #0

    === generated ===
    declare const styles: Styles;
                  ^^^^^^ #0 Atom(Definition)
    interface Styles { readonly 'a_1': string }
                                ^^^^^ #1 Atom(Definition|References|DocumentHighlights)
    styles['a_1'];
            ^^^ #2 Verbatim(Rename)
    export default styles;
    "
  `);
});

test('generates code for all token importers', () => {
  const source = dedent`
    @import './b.module.css';
    @import "./c.module.css";
    @import url(./d.module.css);
    .a_1 { color: red; }
  `;
  expect(run(source)).toMatchInlineSnapshot(`
    "=== source ===
    @import './b.module.css';
                           ¦ #3
             ¦ #1
             ^^^^^^^^^^^^^^ #2
    ¦ #0
    @import "./c.module.css";
                           ¦ #6
             ¦ #4
             ^^^^^^^^^^^^^^ #5
    @import url(./d.module.css);
                              ¦ #9
                ¦ #7
                ^^^^^^^^^^^^^^ #8
    .a_1 { color: red; }
     ^^^ #10
     ^^^ #11

    === generated ===
    type BlockErrorType<T> = [0] extends [1 & T] ? {} : T;
    type StylesOf<T> = BlockErrorType<T> extends { default: infer S } ? BlockErrorType<S> : {};
    declare const styles: Styles & StylesOf<typeof __import_0> & StylesOf<typeof __import_1> & StylesOf<typeof __import_2>;
                  ^^^^^^ #0 Atom(Definition)
    import * as __import_0 from './b.module.css';
                                                ¦ #3 Atom()
                                 ^^^^^^^^^^^^^^ #2 Verbatim(Definition|References|DocumentHighlights|Rename)
                                ¦ #1 Atom()
    import * as __import_1 from "./c.module.css";
                                                ¦ #6 Atom()
                                 ^^^^^^^^^^^^^^ #5 Verbatim(Definition|References|DocumentHighlights|Rename)
                                ¦ #4 Atom()
    import * as __import_2 from './d.module.css';
                                                ¦ #9 Atom()
                                 ^^^^^^^^^^^^^^ #8 Verbatim(Definition|References|DocumentHighlights|Rename)
                                ¦ #7 Atom()
    interface Styles { readonly 'a_1': string }
                                ^^^^^ #10 Atom(Definition|References|DocumentHighlights)
    styles['a_1'];
            ^^^ #11 Verbatim(Rename)
    export default styles;
    "
  `);
});

test('does not generate code for all token importers with a URL specifier', () => {
  expect(run(`@import 'https://example.com/b.module.css';`)).toMatchInlineSnapshot(`
    "=== source ===
    @import 'https://example.com/b.module.css';
    ¦ #0

    === generated ===
    declare const styles: {};
                  ^^^^^^ #0 Atom(Definition)
    export default styles;
    "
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
     ^^^ #1
     ^^^ #2
    ¦ #0
    @value;
    ^^^^^^^ diag#0

    === generated ===
    declare const styles: Styles;
                  ^^^^^^ #0 Atom(Definition)
    interface Styles { readonly 'a_1': string }
                                ^^^^^ #1 Atom(Definition|References|DocumentHighlights)
    styles['a_1'];
            ^^^ #2 Verbatim(Rename)
    export default styles;


    === diagnostics ===
    diag#0: \`@value\` is a invalid syntax."
  `);
});

test('generates code for tokens enabled by the options', () => {
  expect(run(`.a_1 { --a_2: red; }`, { dashedIdents: true })).toMatchInlineSnapshot(`
    "=== source ===
    .a_1 { --a_2: red; }
           ^^^^^ #3
           ^^^^^ #4
     ^^^ #1
     ^^^ #2
    ¦ #0

    === generated ===
    declare const styles: Styles;
                  ^^^^^^ #0 Atom(Definition)
    interface Styles { readonly 'a_1': string }
                                ^^^^^ #1 Atom(Definition|References|DocumentHighlights)
    styles['a_1'];
            ^^^ #2 Verbatim(Rename)
    interface Styles { readonly '--a_2': string }
                                ^^^^^^^ #3 Atom(Definition|References|DocumentHighlights)
    styles['--a_2'];
            ^^^^^ #4 Verbatim(Rename)
    export default styles;
    "
  `);
});

test('generates a module with no exports for a non-module CSS file', () => {
  expect(transformCSS('/test/global.css', `* { margin: 0; }`, defaultOptions)).toStrictEqual({
    text: 'export {};\n',
    mappings: [],
    diagnostics: [],
  });
});
