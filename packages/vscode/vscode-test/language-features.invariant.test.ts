/**
 * @fileoverview
 * This file tests that the language features in CSS modules give the same result from every position and in every
 * project. For CSS files, VS Code may use the results of the standard CSS Language Server instead of tsserver.
 */

import * as assert from 'node:assert/strict';
import { before, describe, it } from 'mocha';
import * as vscode from 'vscode';
import { createFixture } from './util.js';

const tsconfig = JSON.stringify({
  compilerOptions: { module: 'preserve', paths: { '@/*': ['./*'] }, types: [] },
  cmkOptions: { enabled: true },
});

/** The files belong to two projects. */
const files = {
  'tsconfig.json': '{ "files": [], "references": [{ "path": "tsconfig.app.json" }, { "path": "tsconfig.test.json" }] }',
  'tsconfig.app.json': tsconfig,
  'tsconfig.test.json': tsconfig,
  'a.ts': `import styles from './b.module.css';\nstyles.token;\n`,
  'a.module.css': `@import '@/b.module.css';\n@value token from './b.module.css';\n.a_1 { composes: token; }\n`,
  'b.module.css': `.token {}\n.b_1 { composes: token; }\n`,
};

/** Finds the positions in CSS modules where a user can rename the name. */
function findPositions(name: string): { fileName: string; offset: number }[] {
  return (['a.module.css', 'b.module.css'] as const).flatMap((fileName) =>
    // TypeScript cannot rename a file from an import alias.
    Array.from(files[fileName].matchAll(RegExp(`(?<!@/)${name}`, 'gu')), ({ index: offset }) => ({ fileName, offset })),
  );
}

/** Renames the symbol at the position, and returns the contents of the files. */
async function rename(
  files: Record<string, string>,
  fileName: string,
  offset: number,
  newName: string,
): Promise<Record<string, string>> {
  const root = vscode.Uri.file((await createFixture(files)).rootDir);
  const document = await vscode.workspace.openTextDocument(vscode.Uri.joinPath(root, fileName));
  const workspaceEdit = await vscode.commands.executeCommand<vscode.WorkspaceEdit>(
    'vscode.executeDocumentRenameProvider',
    document.uri,
    document.positionAt(offset),
    newName,
  );
  assert.ok(await vscode.workspace.applyEdit(workspaceEdit));

  const contents: Record<string, string> = {};
  for (const [name] of await vscode.workspace.fs.readDirectory(root)) {
    contents[name] = (await vscode.workspace.openTextDocument(vscode.Uri.joinPath(root, name))).getText();
  }
  return contents;
}

before(async () => {
  await vscode.extensions.getExtension('mizdra.css-modules-kit-vscode')!.activate();
});

describe('Rename Symbol', () => {
  for (const [name, newName] of [
    ['token', 'renamed'],
    ['b.module.css', 'c.module.css'],
  ] as const) {
    for (const { fileName, offset } of findPositions(name)) {
      it(`renames all occurrences of ${name} from ${fileName}:${offset}`, async () => {
        assert.deepEqual(
          await rename(files, fileName, offset, newName),
          Object.fromEntries(
            Object.entries(files).map((nameAndText) => nameAndText.map((text) => text.replaceAll(name, newName))),
          ),
        );
      });
    }
  }
  it('does not edit other files from an import alias', async () => {
    const contents = await rename(
      files,
      'a.module.css',
      files['a.module.css'].indexOf('@/b.module.css'),
      'c.module.css',
    );
    assert.deepEqual(contents, { ...files, 'a.module.css': contents['a.module.css'] });
  });
  for (const [namedExports, statement, renamedStatement] of [
    [false, 'const { token } = styles;', 'const { renamed: token } = styles;'],
    [true, `export { token } from './a.module.css';`, `export { renamed as token } from './a.module.css';`],
  ] as const) {
    it(`keeps the name of the variable or export in \`${statement}\``, async () => {
      const files = {
        'tsconfig.json': JSON.stringify({ cmkOptions: { enabled: true, namedExports } }),
        'a.ts': `import styles from './a.module.css';\n${statement}\n`,
        'a.module.css': '.token {}',
      };
      const contents = await rename(files, 'a.module.css', 1, 'renamed');
      assert.equal(contents['a.ts'], files['a.ts'].replace(statement, renamedStatement));
    });
  }
});

describe('Document Link', () => {
  it('links from all import specifiers to the CSS module of the same project', async () => {
    for (const iff of [await createFixture(files), await createFixture(files)]) {
      const document = await vscode.workspace.openTextDocument(iff.paths['a.module.css']);
      const links = await vscode.commands.executeCommand<vscode.DocumentLink[]>(
        'vscode.executeLinkProvider',
        document.uri,
      );
      const target = vscode.Uri.file(iff.paths['b.module.css']).toString();
      assert.deepEqual(
        links.map((link) => ({ text: document.getText(link.range), target: link.target?.toString() })),
        [
          { text: '@/b.module.css', target },
          { text: './b.module.css', target },
        ],
      );
    }
  });
});
