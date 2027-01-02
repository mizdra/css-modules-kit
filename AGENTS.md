# AGENTS.md

## Project Overview

CSS Modules Kit is a toolkit that makes CSS Modules more convenient.

The provided language features and available settings are described in [README.md](./README.md).

Read the following documents before proposing or reviewing a change. Keep them in Japanese when you update them, except for the text in figures. Write it in English, because browsers often cannot translate it.

- [docs/PRODUCT.md](./docs/PRODUCT.md): Product principles. What CSS Modules Kit does and does not do
- [docs/DESIGN.md](./docs/DESIGN.md): Design principles. How the packages are structured and how the code should be written
- [docs/SECURITY.md](./docs/SECURITY.md): Threat model. What CSS Modules Kit guarantees and does not guarantee for malicious input

## Development Commands

```bash
vp run build # Build all packages

vp check --continue-on-error # Run format, lint, and type checks, reporting all failures at once
vp check --fix --continue-on-error # Auto-fix format and lint issues, then report all remaining failures

vp test # Run all tests except VS Code extension tests
vp test --project unit # Run only unit tests
vp test --project e2e # Run only E2E tests
vp test --project repository # Check package.json files, workflows, and documents
vp test packages/core/src/parser/css-module-parser.test.ts # Run a specific test file
vp run vscode-test # Run VS Code extension tests
```

### Updating generated files in examples

The `examples/` directory is used for manual verification of ts-plugin language features in an editor. When adding a new language feature, add a minimal usage example in `examples/`.

The examples directory also contains generated type definition files produced by codegen. If the generated type definition files change, these files must also be updated. You can update them with the following command:

```bash
vp run update-generated-in-examples
```

After updating, commit the example changes separately with `chore(examples): ...`.

## Coding Conventions

### Comments

- Write no comments that restate what the code already says. Let the code speak.
- Exception: a comment is warranted for hidden constraints, surprising behavior, or workarounds that the code alone cannot communicate.

### Error Handling

**Defining error classes**:

- Use classes that extend `Error` for errors to be thrown
- Place error classes in `packages/*/src/error.ts`

```ts
// packages/*/src/error.ts
class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}
```

**Using @throws**:

- For functions that throw, describe exceptions with JSDoc `@throws`
- Propagate `@throws` to calling functions (when not caught by try)

```ts
/**
 * @throws {AuthError} When the user is not authorized
 */
function myFunction() {
  if (!user.isAuthorized()) {
    throw new AuthError('User is not authorized');
  }
}
```

## Testing Conventions

### Test names

- Write test names as concrete verb phrases that describe the expected behavior: `inserts X into Y`, `omits X from Y`, `prioritizes X over Y`. Avoid vague words like `correct`, `properly`, `right`, `handle`, or `work`.
- Do not use undefined terms in test names. If a concept isn't in the glossary, [docs/DESIGN.md](./docs/DESIGN.md), or the code, describe its property directly.
- In `packages/ts-plugin/e2e-test/`, use abstract concepts from the project glossary instead of CSS syntax literals:
  - ❌ ``from `@import` in CSS`` → ✅ `from all token importer`
  - ❌ ``from `@value ... from` in CSS`` → ✅ `from named token importer`

### Test cases

- Keep one representative test case per distinct output structure. If two inputs produce the same abstract output shape, keep one and remove the other. Parser tests are an exception: they cover every supported syntax (see [docs/DESIGN.md](./docs/DESIGN.md)).
- Use `dedent` only for multiline template literals. Single-line fixtures should use a plain backtick string or a variable directly — not wrapped in `dedent`.

### Preventing regressions

When fixing a bug, add the simplest check that detects it and similar bugs. Use the first one that applies:

1. A type or a lint rule. `scripts/oxlint-plugin/restricted-syntax.ts` contains the rules for this repository.
2. A check of package.json files, workflows, or documents in `scripts/repository-test/`.
3. An example or a condition in `*.invariant.test.ts`. These tests check conditions that must hold for all examples in a table, e.g. every occurrence of a token returns the same references. When supporting a new syntax or option, also add an example to the tables.
4. A separate test.

## Glossary

- **Token**: A generic term for things exported by CSS Modules, such as class names, IDs, `@value` definitions, `@keyframes` names, container names (when `cmkOptions.container` is enabled), and `<dashed-ident>`s (custom properties, when `cmkOptions.dashedIdents` is enabled).
- **Token importer**: A statement that imports tokens from another file. The imported tokens are also exported from the current file. There are two kinds:
  - **All token importer**: Imports all tokens exported by another file, like `@import '<specifier>'`.
  - **Named token importer**: Imports specific tokens from another file, like `@value <name>, <name> as <local-name> from '<specifier>'`. It holds an entry per imported token.
- **Token reference**: A usage of a token elsewhere in the CSS. Currently produced for `animation-name: <name>`, `composes: <name>`, and `@container <name> (...)`. There are two kinds:
  - **Local token reference**: References a token available in the current file. The token may be defined in the same file (e.g. `@keyframes`) or imported via `@import` / `@value ... from`.
  - **External token reference**: References tokens exported by another file, like `composes: <name> ... from '<specifier>'`. One reference corresponds to one `from` clause and holds an entry per referenced token.
- **Unmatched file**: A file that CSS Modules Kit does not treat as a CSS module. Its name does not end with `.module.css`, it is not matched by `include`, or it is matched by `exclude` in tsconfig.json. `matchesPattern` returns `false` for it.
- **Diagnostic**: An object representing errors or warnings
- **cmkOptions**: Various option settings for CSS Modules Kit

## Tech Stack

- TypeScript
- Vite+ (`vp`) — unified toolchain for test, lint, fmt
- pnpm, pnpm workspaces
- Changesets

## Development Flow

- Write PR descriptions and commit messages in English
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/)
  - `<type>` is one of: feat, fix, docs, refactor, test, chore, deps
  - `[optional scope]`: choose one of core, core-strada, ts-plugin, codegen, vscode, stylelint-plugin, eslint-plugin, content-mapper, zed
    - For changes spanning multiple packages, use comma-separated scopes like `feat(core, ts-plugin): ...`
- If you make changes that affect users, add a changeset file under `.changeset`
  - As a rule, the changeset body is a single summary line. Add more lines only when users need guidance, such as migration steps for a breaking change.
- PR descriptions should be readable without knowledge of internal implementation details. Do not include API-level jargon or notes that only make sense after reading the source.
- Assign appropriate labels when creating a PR
  - `Type: Breaking Change`: Breaking changes
  - `Type: Bug`: Bug fixes
  - `Type: Documentation`: Documentation changes
  - `Type: Feature`: New features
  - `Type: Refactoring`: Refactoring
  - `Type: Testing`: Test additions/modifications
  - `Type: Maintenance`: Repository maintenance
  - `Type: CI`: CI/CD changes
  - `Type: Security`: Security-related changes
  - `Type: Dependencies`: Dependency updates
