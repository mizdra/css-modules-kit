/**
 * @fileoverview
 * This file tests the behavior of the Extension when TypeScript 7 is enabled. In that case, tsserver is not available.
 *
 * VS Code enables TypeScript 7 if the setting `js/ts.experimental.useTsgo` is `true` and the extension of TypeScript 7
 * is installed. `fixtures/typescript-7/native-preview` is an empty extension with the ID of the extension of TypeScript 7.
 */

import * as assert from 'node:assert/strict';
import { it } from 'mocha';
import * as vscode from 'vscode';
import { waitFor } from './util.js';

const workspaceRoot = vscode.workspace.workspaceFolders![0]!.uri;
const aModuleCSSPath = vscode.Uri.joinPath(workspaceRoot, 'src/a.module.css');

it('leaves the language features to the standard CSS Language Server', async () => {
  await vscode.workspace.openTextDocument(aModuleCSSPath);
  await vscode.extensions.getExtension('mizdra.css-modules-kit-vscode')!.activate();
  const commands = await vscode.commands.getCommands(true);
  assert.ok(!commands.includes('typescript.tsserverRequest'));

  // Wait for the standard CSS Language Server to be started
  await waitFor(async () => {
    const workspaceEdit = await vscode.commands.executeCommand<vscode.WorkspaceEdit>(
      'vscode.executeDocumentRenameProvider',
      aModuleCSSPath,
      new vscode.Position(0, 1), // `a_1`
      'a_1_renamed',
    );
    assert.equal(workspaceEdit.size, 1);
  });
});
