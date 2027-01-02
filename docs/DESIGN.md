# 設計原則

> メンテナーが保守しやすいように、この文書は日本語で書いています。
>
> This document is written in Japanese so that the maintainer can keep it up to date.

CSS Modules Kit のコードをどう書くかを決める原則です。

## パッケージ

css-modules-kit は、いくつものパッケージで構成されています。TypeScript のバージョンによって、利用できるパッケージが異なります。

![codegen、ts-plugin、core-strada は TypeScript 6 以前で、content-mapper は TypeScript 7 以降で使えます。core、eslint-plugin、stylelint-plugin はどちらでも使えます。](./packages.svg)

| パッケージ                          | 役割                                                                                      |
| ----------------------------------- | ----------------------------------------------------------------------------------------- |
| `core`                              | ほかのパッケージが共通で使うライブラリ。`typescript` パッケージに依存しない               |
| `core-strada`                       | `codegen` と `ts-plugin` が共通で使うライブラリ。TypeScript 6 以前の API に依存する       |
| `codegen`                           | CSS Modules の型定義ファイル（`.d.ts`）を生成するコマンド `cmk` を提供する                |
| `ts-plugin`                         | TypeScript Language Service Plugin として、定義への移動などの言語機能をエディタに提供する |
| `content-mapper`                    | TypeScript 7 以降で、`codegen` と `ts-plugin` の両方の役割を担う                          |
| `eslint-plugin`、`stylelint-plugin` | リンターのルールを提供する                                                                |
| `vscode`、`zed`                     | VS Code と Zed の拡張。それぞれのエディタで `ts-plugin` を動かす                          |

## フェーズ

codegen、ts-plugin、content-mapper は、CSS Module ファイルを次のフェーズに分けて処理します。右の 2 列は、それぞれのフェーズがどこで実装されているかを表します。

| フェーズ  | 役割                                                                                       | TypeScript 6 以前                   | TypeScript 7 以降                    |
| --------- | ------------------------------------------------------------------------------------------ | ----------------------------------- | ------------------------------------ |
| parse     | CSS Module ファイルを、`CSSModule` 型に変換する                                            | `core` の `css-module-parser.ts`    | `core` の `css-module-parser.ts`     |
| transform | `CSSModule` 型から、型定義と、CSS での位置との対応（mapping）を作る                        | `core-strada` の `dts-generator.ts` | `content-mapper` の `transformer.ts` |
| check     | 複数のファイルを横断しないと分からない問題を報告する（例: 存在しないファイルのインポート） | `core-strada` の `checker.ts`       | なし                                 |
| emit      | 型定義を、`.d.ts` ファイルに書き出す                                                       | `codegen` の `dts-writer.ts`        | なし                                 |

TypeScript 7 以降では、check は TypeScript コンパイラの型検査に委譲します。emit は、`.d.ts` ファイルが不要なので行いません。

ts-plugin は Volar.js に、content-mapper は TypeScript コンパイラに、型定義と mapping を直接渡します。Volar.js と TypeScript コンパイラは、mapping を使って、型定義と CSS のコードの位置情報を対応付けます。

## `CSSModule` 型

`CSSModule` 型（[`packages/core/src/type.ts`](../packages/core/src/type.ts)）は、CSS Module ファイルの抽象表現です。トークン（クラス名のように、CSS Modules がエクスポートする名前）の定義、インポート、参照などを、次のプロパティに持ちます。

```typescript
interface CSSModule {
  /** ファイルの絶対パス */
  fileName: string;
  /** ファイルの内容 */
  text: string;
  /** トークンの定義 */
  localTokens: Token[];
  /** トークンのインポート */
  tokenImporters: (AllTokenImporter | NamedTokenImporter)[];
  /** トークンの参照 */
  tokenReferences: (LocalTokenReference | ExternalTokenReference)[];
  /** parse フェーズで見つけた問題 */
  diagnostics: DiagnosticWithLocation[];
}
```

`Token` などの型は、名前や位置は持ちますが、どの構文で書かれたかは持ちません。たとえば、`.foo {}` と `@keyframes foo {}` は、どちらも `Token` 型になります。

```mermaid
flowchart LR
  subgraph css["CSS Module file"]
    s1[".foo { … }"]
    s2["@keyframes foo { … }"]
    s3["@value foo: red;"]
    s4["composes: foo;"]
    s5["animation-name: foo;"]
    s6["@import './b.module.css';"]
  end
  subgraph abstract["Abstract representation"]
    m1["Token<br>(name: 'foo')"]
    m2["LocalTokenReference<br>(name: 'foo')"]
    m3["AllTokenImporter<br>(from: './b.module.css')"]
  end
  s1 --> m1
  s2 -- parse --> m1
  s3 --> m1
  s4 --> m2
  s5 --> m2
  s6 --> m3
```

parse より後のフェーズは、CSS Module ファイルではなく、`CSSModule` 型をもとに処理します。そのため、対応する構文が増えても、これらのフェーズの実装は変えずに済みます。

## 原則

### TypeScript にある機能は、自前で実装せず TypeScript に任せる

定義への移動、参照の検索、名前の変更、型検査、指定子の解決、`tsconfig.json` の読み込みがこれに当たります。挙動を TypeScript とそろえるためです。

### CSS の構文に依存するのはパーサーだけにする

どの構文で書かれたかを、`CSSModule` に持たせません。対応する構文が増えても、parse より後のフェーズを変えずに済むようにするためです。

構文の網羅はパーサーのテストで行い、ほかのテストでは代表例だけを試します。

### 各ファイルの型定義は、ほかのファイルから独立して生成できるようにする

ほかのファイルの内容や有無に依存させません。TypeScript の `isolatedDeclarations` と同じ考え方です。変更されたファイルの型定義だけを再生成したり、複数のファイルの型定義を並列に生成したりできるようにするためです。

### 1 ファイルを読むだけで分かる問題は、パーサーが報告する

ほかのファイルが変わっても調べ直さずに済み、問題の報告結果のキャッシュや、並列処理がしやすいためです。

### 型定義では、トークン名を常にクオートで囲む

`foo` のような、クオートなしでも書ける名前も、`'foo'` と書きます。名前によって書き方を変えると、分岐が増え、実装とテストが複雑になるためです。

### パーサーは、構文エラーに対してトレラントにする

構文エラーがあっても解析を中断せず、読み取れた分を返します。編集中の CSS には、構文エラーがよくあるためです。

### `core` は `typescript` パッケージに依存させない

リンターのプラグインを、`typescript` パッケージなしで使えるようにし、content-mapper とも共有するためです。TypeScript 6 以前の API が必要なコードは、`core-strada` に置きます。

### サポートしないエッジケースは、コメント、テスト、ドキュメントのいずれかに明記する

意図してサポートしていないのか、不具合なのかを、後から区別できるようにするためです。
