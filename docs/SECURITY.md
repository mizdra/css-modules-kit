# 脅威モデル

> メンテナーが保守しやすいように、この文書は日本語で書いています。
>
> This document is written in Japanese so that the maintainer can keep it up to date.

悪意のある CSS Module ファイルや `tsconfig.json` を処理するときに、何を保証し、何を保証しないかを説明します。

この文書は、TypeScript の [tsc Security Properties](https://github.com/microsoft/TypeScript/wiki/tsc-Security-Properties) を参考にしています。

## 保証すること

守られていなければ、脆弱性として直します。

- **任意のコードは実行されません。** 悪意のある CSS Module ファイルや `tsconfig.json` を処理しても、その内容がコードとして実行されることはありません。
- **副作用は、`cmk` によるファイルの書き出しと削除だけです。** CSS Module ファイルや `tsconfig.json` を処理するときに、外部と通信したり、ほかのプロセスを起動したりしません。

## 保証しないこと

次のことが起きても、脆弱性としては扱いません。

- **`--runExternalCode` による任意コードの実行**: このオプションを付けると、`tsc` は、`tsconfig.json` の `contentMappers` に書かれたパッケージを実行します。信頼できないプロジェクトでは付けないでください。
- **プロジェクトの外への書き出しと削除**: `cmk` は、`tsconfig.json` の `dtsOutDir` などに従います。悪意のある `tsconfig.json` によって、プロジェクトの外のファイルが上書きされたり、削除されたりすることがあります。
- **プロジェクトの外の読み取り**: CSS Modules Kit は、`tsconfig.json` の `include` や `extends`、CSS の `@import` などが指すファイルを読み取ります。悪意のある入力によって、プロジェクトの外のファイルが読み取られることがあります。
  - 読み取った内容の一部は、エラーメッセージや型定義に含まれることがあります。それらを信頼できない相手と共有すると、ローカルのファイルの内容が漏れるおそれがあります。
- **クラッシュやリソースの過剰消費**: 悪意のある入力によって、クラッシュしたり、CPU やメモリを過剰に消費したりすることがあります。通常の不具合として直します。

## css-modules-kit リポジトリの開発とリリース

リリースに悪意のあるコードが混ざることを防ぎます。

- 外部からの PR の内容は信頼しません。フォークからの PR で動く CI には、書き込み権限も secrets も渡しません。
- changeset と、それをもとに作られるリリースノートのドラフト（"Version Packages" PR の説明）も信頼しません。外部の貢献者が書いた文章を含むことがあるためです。リリースの workflow では、コマンドとして実行されないように、データとしてだけ扱います。
- 依存する npm パッケージと GitHub Actions は、乗っ取られることがあるものとして扱います。CI では、ロックファイルで固定したバージョンを使い、npm パッケージの lifecycle script（`postinstall` など）は実行しません。
- 公開するパッケージの依存を増やすときは、先にメンテナーの了承を得ます。
- npm への公開は、CI が用意したバージョンを人が承認してから行います。
