// oxlint-disable-next-line no-restricted-imports
import { dirname, join } from 'node:path';
import type {
  CSSModulesKitDocumentLinkRequest,
  CSSModulesKitDocumentLinkResponse,
  CSSModulesKitGetEditsForFileRenameRequest,
  CSSModulesKitGetEditsForFileRenameResponse,
  CSSModulesKitRenameInfoRequest,
  CSSModulesKitRenameInfoResponse,
  CSSModulesKitRenameRequest,
  CSSModulesKitRenameResponse,
} from '@css-modules-kit/ts-plugin/type';
import * as vscode from 'vscode';

const TSSERVER_REQUEST_COMMAND = 'typescript.tsserverRequest';

/**
 * Sends a request to tsserver. Returns `undefined` if the request fails.
 */
async function requestTsserver<Res>(command: string, args: unknown): Promise<Res | undefined> {
  try {
    return await vscode.commands.executeCommand<Res>(TSSERVER_REQUEST_COMMAND, command, args);
  } catch {
    // `vscode.typescript-language-features` unregisters `typescript.tsserverRequest` without reloading the window
    // when the user switches to TypeScript 7. Fall back to the standard CSS Language Server in that case.
    return undefined;
  }
}

async function buildFileRenameEdit(oldFilePath: string, newName: string): Promise<vscode.WorkspaceEdit | undefined> {
  const newFilePath = join(dirname(oldFilePath), newName);
  const editsRes = await requestTsserver<CSSModulesKitGetEditsForFileRenameResponse>(
    '_css-modules-kit:getEditsForFileRename',
    { oldFilePath, newFilePath } satisfies CSSModulesKitGetEditsForFileRenameRequest['arguments'],
  );
  if (!editsRes?.success || !editsRes.body?.result) return undefined;

  const edit = new vscode.WorkspaceEdit();
  edit.renameFile(vscode.Uri.file(oldFilePath), vscode.Uri.file(newFilePath));
  for (const fileEdit of editsRes.body.result) {
    // oxlint-disable-next-line no-await-in-loop
    const targetDoc = await vscode.workspace.openTextDocument(fileEdit.fileName);
    for (const change of fileEdit.textChanges) {
      const start = targetDoc.positionAt(change.span.start);
      const end = targetDoc.positionAt(change.span.start + change.span.length);
      edit.replace(vscode.Uri.file(fileEdit.fileName), new vscode.Range(start, end), change.newText);
    }
  }
  return edit;
}

export async function activate(context: vscode.ExtensionContext) {
  console.log('[css-modules-kit-vscode] Activated');

  const tsExtension = vscode.extensions.getExtension('vscode.typescript-language-features');
  if (!tsExtension) {
    console.log(
      '[css-modules-kit-vscode] `vscode.typescript-language-features` is disabled, so CSS Modules Kit does nothing',
    );
    return;
  }
  // By default, `vscode.typescript-language-features` is not activated when a user opens *.css in VS Code.
  // So, activate it manually.
  if (!tsExtension.isActive) {
    console.log('[css-modules-kit-vscode] Activating `vscode.typescript-language-features`');
  }
  await tsExtension.activate();

  // When TypeScript 7 is enabled, `vscode.typescript-language-features` does not start tsserver and does not register
  // `typescript.tsserverRequest`. Since the extension exposes no API to tell which mode it runs in, check the command.
  const commands = await vscode.commands.getCommands(true);
  if (!commands.includes(TSSERVER_REQUEST_COMMAND)) {
    console.log(
      '[css-modules-kit-vscode] tsserver is not available (e.g. TypeScript 7 is enabled), so CSS Modules Kit does nothing',
    );
    return;
  }

  context.subscriptions.push(
    // In VS Code, tsserver typically conflicts with the standard CSS Language Server, causing some language features to malfunction.
    // Therefore, an approach called "Request Forwarding to tsserver" is used to avoid this conflict.
    // See https://github.com/mizdra/css-modules-kit/pull/207 for more details.
    vscode.languages.registerRenameProvider(
      { scheme: 'file', language: 'css' },
      {
        async provideRenameEdits(document, position, newName, _token) {
          // Detect a file rename (renaming a CSS module via its `@import` / `@value ... from` specifier).
          // When the language service reports `fileToRename`, the editor must perform a file rename plus a
          // `getEditsForFileRename`-driven import update.
          const infoRes = await requestTsserver<CSSModulesKitRenameInfoResponse>('_css-modules-kit:renameInfo', {
            fileName: document.fileName,
            position: document.offsetAt(position),
          } satisfies CSSModulesKitRenameInfoRequest['arguments']);
          const info = infoRes?.success ? infoRes.body?.result : undefined;
          if (info?.canRename && info.fileToRename) {
            return buildFileRenameEdit(info.fileToRename, newName);
          }

          const res = await requestTsserver<CSSModulesKitRenameResponse>('_css-modules-kit:rename', {
            fileName: document.fileName,
            position: document.offsetAt(position),
          } satisfies CSSModulesKitRenameRequest['arguments']);
          // If the response does not contain any results, return undefined to fall back to standard CSS Language Server.
          if (!res?.success || !res.body || !res.body.result || res.body.result.length === 0) return;
          const edit = new vscode.WorkspaceEdit();
          for (const location of res.body.result) {
            // oxlint-disable-next-line no-await-in-loop
            const document = await vscode.workspace.openTextDocument(location.fileName);
            const start = document.positionAt(location.textSpan.start);
            const end = document.positionAt(location.textSpan.start + location.textSpan.length);
            edit.replace(vscode.Uri.file(location.fileName), new vscode.Range(start, end), newName);
          }
          return edit;
        },
        async prepareRename(document, position, _token) {
          const res = await requestTsserver<CSSModulesKitRenameInfoResponse>('_css-modules-kit:renameInfo', {
            fileName: document.fileName,
            position: document.offsetAt(position),
          } satisfies CSSModulesKitRenameInfoRequest['arguments']);
          // If the response does not contain any results, return undefined to fall back to standard CSS Language Server.
          if (!res?.success || !res.body || !res.body.result.canRename) return;
          return new vscode.Range(
            document.positionAt(res.body.result.triggerSpan.start),
            document.positionAt(res.body.result.triggerSpan.start + res.body.result.triggerSpan.length),
          );
        },
      },
    ),
    vscode.languages.registerDocumentLinkProvider(
      { scheme: 'file', language: 'css' },
      {
        async provideDocumentLinks(document, _token) {
          const res = await requestTsserver<CSSModulesKitDocumentLinkResponse>('_css-modules-kit:documentLink', {
            fileName: document.fileName,
          } satisfies CSSModulesKitDocumentLinkRequest['arguments']);
          // If the response does not contain any results, return undefined to fall back to standard CSS Language Server.
          if (!res?.success || !res.body || res.body.result.length === 0) return;
          return res.body.result.map((link) => {
            return new vscode.DocumentLink(
              new vscode.Range(
                document.positionAt(link.textSpan.start),
                document.positionAt(link.textSpan.start + link.textSpan.length),
              ),
              vscode.Uri.file(link.fileName),
            );
          });
        },
      },
    ),
  );
}
