# 製品原則

> メンテナーが保守しやすいように、この文書は日本語で書いています。
>
> This document is written in Japanese so that the maintainer can keep it up to date.

CSS Modules Kit が何をして、何をしないかを決める原則です。

## 目的

CSS Modules では、型定義を生成するツール、エディタの拡張、リンターのプラグインなど、さまざまなツールが使われます。しかし、開発元の異なるツールを組み合わせると、次の問題が起きます。

- ツール同士が連携できるように、ツールの設定を調整する必要がある
- サポートする CSS Modules の機能がツールごとに異なり、利用者が混乱する

CSS Modules Kit は、これらのツールをまとめて提供し、問題を解決します。ツールは細かな調整なしで連携し、サポートする CSS Modules の機能も統一されています。

## 対象の利用者

Sass や Less を使わずに CSS Modules を書き、TypeScript から使う人を対象とします。

## 原則

### どのエディタでも動く方法を優先する

どのエディタの利用者も、同じ機能を使えるようにするためです。1 つのエディタでしか使えない仕組みは、ほかに方法がないときに限って使います。

### バンドラーが CSS Module ファイルでサポートする機能は、CSS Modules Kit でもサポートする

CSS Modules の構文、`@import` などを、バンドラーの挙動に合わせます。対象は、主要なバンドラー（webpack、Vite、Turbopack）のいずれかがサポートする機能です。バンドラーとの互換性を維持し、利用者を混乱させないためです。

### CSS Module ファイルに誤りがあっても、型検査、言語機能、リンターがベストエフォートで動くようにする

編集中は、誤りが一時的に起きやすいためです。どのような誤りがあっても、クラッシュしないことは最低限保証します。そのうえで、できる範囲で機能を動かします。たとえば、構文エラーがあっても、読み取れたトークンでは言語機能が動くようにします。存在しないファイルをインポートしていても、`styles` を `any` にしません。

### 報告するのは CSS Modules 固有の問題だけにする

存在しないトークンの参照（例: TypeScript の `styles.unknownToken`、CSS の `animation-name: unknownToken`）などは報告します。CSS の文法エラーは報告せず、バンドラーや CSS Language Server に任せます。ほかのツールと同じ問題を報告する仕組みを省き、実装を単純に保つためです。

### eslint-plugin と stylelint-plugin で、同じルールを提供する

利用者が好きなリンターを使えるようにするためです。

### ツールは 1 つずつでも使えるようにする

利用者が、必要なツールだけを導入できるようにするためです。

### TypeScript を参考にできる仕様や挙動は、TypeScript に合わせる

たとえば、`tsconfig.json` の読み方、`cmk` がエラーを表示する形式、`--watch` の挙動がこれに当たります。CSS Modules Kit は TypeScript とセットで使うので、TypeScript の利用者に馴染みのある挙動にしたほうが、利用者を混乱させずに済むためです。

### `@import` などの指定子は、TypeScript の規則で解決する

バンドラーごとの解決規則には対応しません。指定子の解決を TypeScript に任せ、実装を単純に保つためです。

バンドラーと挙動が異なるときは、利用者が TypeScript の設定で合わせます。

- インポートエイリアスを使う: [`compilerOptions.paths`](https://www.typescriptlang.org/tsconfig/#paths)（例: `"paths": { "@/*": ["src/*"] }`）か、`package.json` の [`imports`](https://nodejs.org/api/packages.html#imports)
- `.css` を省略する: [`compilerOptions.moduleSuffixes`](https://www.typescriptlang.org/tsconfig/#moduleSuffixes)（例: `"moduleSuffixes": [".css", ""]`）
- `style` 条件を解決する: [`compilerOptions.customConditions`](https://www.typescriptlang.org/tsconfig/#customConditions)（例: `"customConditions": ["style"]`）

### 多くの利用者が、既定の設定のまま使えるようにする

手軽に導入できるようにするためです。多くのバンドラーが対応する機能は既定で有効にし、一部のバンドラーだけが対応する機能は既定で無効にします。

### 完全さより、保守し続けられる単純さを選ぶ

一般的なユースケースはサポートします。エッジケースは、実装が複雑になるなら、サポートしないことを許容します。

### `core` と `core-strada` は、内部用のパッケージとする

外部から使うことはサポートしません。破壊的変更を予告なく入れられるようにするためです。

## やらないこと

- **Sass と Less への対応**
  - 理由: 実装を単純に保つため
  - 回避方法: [happy-css-modules](https://github.com/mizdra/happy-css-modules) を使う。言語機能は CSS Modules Kit ほど豊富ではないが、コード補完や定義への移動などの基本的な機能を提供している
- **トークン名のキャメルケースやスネークケースへの変換**
  - `.foo-bar` を `styles.fooBar` や `styles.foo_bar` としてエクスポートする機能のこと
  - 理由: 変換前と変換後のどちらの名前でも使えるようにすると、名前変更の結果が 1 つに決まらなくなるため
  - 回避方法: 次のどちらかを使う
    - CSS で、`.foo-bar` の代わりに `.fooBar` や `.foo_bar` と書く
    - TypeScript で、`styles['foo-bar']` と書く
- **トークンのスコープをデフォルトでグローバルにする設定への対応**
  - css-loader の `modules.mode: 'global'` や、Vite の `css.modules.scopeBehaviour: 'global'` のこと
  - 理由:
    - 主要なバンドラーでは、トークンのスコープはデフォルトでローカルであり、グローバルに変える利用者は基本的にいないため
    - 実装を単純に保つため
- **括弧なしの `:local` と `:global` への対応**
  - `:local .foo {...}` や `:global .foo {...}` のような書き方のこと
  - 理由: 仕様が複雑で、ほかの書き方で代えられるため
  - 回避方法: 次の書き方を使う
    - `:local .foo {...}` の代わりに、`:local(.foo) {...}`
    - `:global .foo {...}` の代わりに、`:global(.foo) {...}`
- **`@keyframes :local(foo) {...}` への対応**
  - 理由: ほかの書き方で代えられるため
  - 回避方法: `@keyframes foo {...}` と書く
  - `@keyframes :global(foo) {...}` はサポートしている
- **コンテナ名に書かれた `local(...)` と `global(...)` への対応**
  - `container-name: local(foo)` のような書き方のこと
  - 理由:
    - CSS の構文に違反するため。[CSS の仕様](https://drafts.csswg.org/css-conditional-5/#container-name)では、コンテナ名に関数を書けない
    - 実装しているバンドラーがないため。Lightning CSS は、[コンテナ名をスコープ化する](https://lightningcss.dev/css-modules.html#container-queries)が、`local(...)` と `global(...)` には対応していない。css-loader は、コンテナ名をスコープ化しない
  - 将来、Lightning CSS か css-loader が対応したら、実装を検討する
  - `animation-name` などに書かれた `local(...)` と `global(...)` には、css-loader が実装しているので対応している
- **VS Code for Web への対応**
  - 理由: 利用者が少ないため

## TypeScript のバージョンごとのサポート方針

TypeScript 7.1 以降では、content-mapper が ts-plugin と codegen を置き換えます。新しい開発は content-mapper に集中します。

ts-plugin と codegen は、TypeScript 6 以前の利用者のために更新を続けます。ただし、不具合や要望に対応しないことがあります。

ts-plugin の機能をすべて content-mapper で提供することは保証しません。また、一部の機能は、LSP middleware を使って VS Code だけで提供するかもしれません。今の対応状況は [`packages/content-mapper/README.md` の Support Status](../packages/content-mapper/README.md#support-status) にあります。
