import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createMessageConnection, StreamMessageReader, StreamMessageWriter } from 'vscode-jsonrpc/node';

export interface Position {
  line: number;
  character: number;
}

export interface Range {
  start: Position;
  end: Position;
}

export type FileLocation = { file: string; position: Position };

export type FileSpan = { file: string; range: Range };

export type RenameLocation = FileSpan & { newText?: string };

export type FileRename = { oldFile: string; newFile: string };

export type RenameResult = { locations: RenameLocation[]; fileRenames: FileRename[] };

export type PrepareRenameResult = FileSpan & { placeholder?: string };

export type HoverResult = FileSpan & { contents: string };

export type Diagnostic = {
  range: Range;
  severity?: number;
  code?: number | string;
  source?: string;
  message: string;
};

export const DiagnosticSeverity = { Error: 1, Warning: 2, Information: 3, Hint: 4 } as const;

interface LSPLocation {
  uri: string;
  range: Range;
}

interface LSPTextEdit {
  range: Range;
  newText: string;
}

interface LSPTextDocumentEdit {
  textDocument: { uri: string };
  edits: LSPTextEdit[];
}

interface LSPRenameFile {
  kind: 'rename';
  oldUri: string;
  newUri: string;
}

interface LSPWorkspaceEdit {
  changes?: Record<string, LSPTextEdit[]>;
  documentChanges?: (LSPTextDocumentEdit | LSPRenameFile)[];
}

/** A thin client for the TypeScript language server. */
export interface LanguageClient {
  sendDidOpen(files: readonly string[]): Promise<void>;
  sendDefinition(args: FileLocation): Promise<FileSpan[]>;
  sendReferences(args: FileLocation): Promise<FileSpan[]>;
  sendDocumentHighlight(args: FileLocation): Promise<FileSpan[]>;
  sendHover(args: FileLocation): Promise<HoverResult | null>;
  sendPrepareRename(args: FileLocation): Promise<PrepareRenameResult | null>;
  sendRename(args: FileLocation, newName?: string): Promise<RenameResult>;
  sendDocumentDiagnostic(file: string): Promise<Diagnostic[]>;
  sendWillRenameFiles(args: { oldFile: string; newFile: string }): Promise<RenameLocation[]>;
}

export function formatPath(path: string) {
  // On Windows, the server returns paths with '/' instead of '\\' and with a lowercase drive letter.
  return path.replaceAll('\\', '/').replace(/^[A-Z]:/u, (drive) => drive.toLowerCase());
}

function toFileUri(filePath: string): string {
  return pathToFileURL(filePath).href;
}

function toFilePath(uri: string): string {
  return formatPath(fileURLToPath(uri));
}

function comparePositions(a: Position, b: Position): number {
  return a.line - b.line || a.character - b.character;
}

function compareFileSpans(a: FileSpan, b: FileSpan): number {
  return a.file.localeCompare(b.file) || comparePositions(a.range.start, b.range.start);
}

function normalizeDefinitions(result: LSPLocation | LSPLocation[] | null): FileSpan[] {
  if (result === null) return [];
  return normalizeLocations(Array.isArray(result) ? result : [result]);
}

function normalizeLocations(locations: readonly LSPLocation[] | null): FileSpan[] {
  return (locations ?? [])
    .map((location) => ({ file: toFilePath(location.uri), range: location.range }))
    .toSorted(compareFileSpans);
}

function normalizeRenameLocations(edit: LSPWorkspaceEdit | null, newName?: string): RenameLocation[] {
  const editsPerUri: [string, LSPTextEdit[]][] = [
    ...Object.entries(edit?.changes ?? {}),
    ...(edit?.documentChanges ?? [])
      .filter((change): change is LSPTextDocumentEdit => 'textDocument' in change)
      .map(({ textDocument, edits }): [string, LSPTextEdit[]] => [textDocument.uri, edits]),
  ];
  return editsPerUri
    .flatMap(([uri, edits]) =>
      edits.map((textEdit) => ({
        file: toFilePath(uri),
        range: textEdit.range,
        ...(textEdit.newText === newName ? {} : { newText: textEdit.newText }),
      })),
    )
    .toSorted(compareFileSpans);
}

function normalizeFileRenames(edit: LSPWorkspaceEdit | null): FileRename[] {
  return (edit?.documentChanges ?? [])
    .filter((change): change is LSPRenameFile => 'kind' in change)
    .map(({ oldUri, newUri }) => ({ oldFile: toFilePath(oldUri), newFile: toFilePath(newUri) }));
}

function normalizeDiagnostics(diagnostics: readonly Diagnostic[]): Diagnostic[] {
  return diagnostics
    .filter((diagnostic) => diagnostic.severity !== DiagnosticSeverity.Hint)
    .map((diagnostic) => ({
      range: diagnostic.range,
      ...('severity' in diagnostic ? { severity: diagnostic.severity } : {}),
      ...('code' in diagnostic ? { code: diagnostic.code } : {}),
      ...('source' in diagnostic ? { source: diagnostic.source } : {}),
      message: diagnostic.message,
    }))
    .toSorted((a, b) => comparePositions(a.range.start, b.range.start));
}

function languageIdOf(filePath: string): string {
  if (filePath.endsWith('.tsx')) return 'typescriptreact';
  if (filePath.endsWith('.ts')) return 'typescript';
  if (filePath.endsWith('.css')) return 'css';
  return 'plaintext';
}

/**
 * Launches a TypeScript language server with `rootDir` as its workspace folder.
 */
export async function launchLanguageClient(rootDir: string): Promise<LanguageClient> {
  const tscPath = resolve(import.meta.dirname, '../../node_modules/typescript/bin/tsc');
  const proc = spawn(process.execPath, [tscPath, '--lsp', '-stdio'], { stdio: ['pipe', 'pipe', 'inherit'] });
  const connection = createMessageConnection(new StreamMessageReader(proc.stdout), new StreamMessageWriter(proc.stdin));
  // The tests need neither user settings nor dynamic capability registration, so every
  // server-to-client request is answered with an empty result.
  connection.onRequest(() => null);
  connection.listen();
  // Rejects the pending requests.
  proc.on('exit', () => connection.dispose());

  // oxlint-disable-next-line @typescript-eslint/no-explicit-any
  async function sendRequest(method: string, params: unknown): Promise<any> {
    return connection.sendRequest(method, params);
  }

  async function sendNotification(method: string, params: unknown): Promise<void> {
    await connection.sendNotification(method, params);
  }

  await sendRequest('initialize', {
    processId: process.pid,
    rootUri: toFileUri(rootDir),
    // The capabilities that common editors support.
    capabilities: {
      workspace: { workspaceEdit: { documentChanges: true, resourceOperations: ['create', 'rename', 'delete'] } },
    },
    initializationOptions: { runExternalCode: true },
  });
  await sendNotification('initialized', {});

  return {
    async sendDidOpen(files) {
      for (const file of files) {
        await sendNotification('textDocument/didOpen', {
          textDocument: {
            uri: toFileUri(file),
            languageId: languageIdOf(file),
            version: 1,
            text: readFileSync(file, 'utf8'),
          },
        });
      }
    },
    async sendDefinition(args) {
      const result = await sendRequest('textDocument/definition', {
        textDocument: { uri: toFileUri(args.file) },
        position: args.position,
      });
      return normalizeDefinitions(result);
    },
    async sendReferences(args) {
      const result = await sendRequest('textDocument/references', {
        textDocument: { uri: toFileUri(args.file) },
        position: args.position,
        context: { includeDeclaration: true },
      });
      return normalizeLocations(result);
    },
    async sendDocumentHighlight(args) {
      const result: { range: Range }[] | null = await sendRequest('textDocument/documentHighlight', {
        textDocument: { uri: toFileUri(args.file) },
        position: args.position,
      });
      return (result ?? []).map(({ range }) => ({ file: formatPath(args.file), range })).toSorted(compareFileSpans);
    },
    async sendHover(args) {
      const result: { contents: { value: string }; range: Range } | null = await sendRequest('textDocument/hover', {
        textDocument: { uri: toFileUri(args.file) },
        position: args.position,
      });
      if (result === null) return null;
      return { file: formatPath(args.file), range: result.range, contents: result.contents.value };
    },
    async sendPrepareRename(args) {
      const result: Range | { range: Range; placeholder: string } | null = await sendRequest(
        'textDocument/prepareRename',
        { textDocument: { uri: toFileUri(args.file) }, position: args.position },
      );
      if (result === null) return null;
      if ('range' in result)
        return { file: formatPath(args.file), range: result.range, placeholder: result.placeholder };
      return { file: formatPath(args.file), range: result };
    },
    async sendRename(args, newName = 'renamed') {
      const result = await sendRequest('textDocument/rename', {
        textDocument: { uri: toFileUri(args.file) },
        position: args.position,
        newName,
      });
      return { locations: normalizeRenameLocations(result, newName), fileRenames: normalizeFileRenames(result) };
    },
    async sendDocumentDiagnostic(file) {
      const result: { items: Diagnostic[] } = await sendRequest('textDocument/diagnostic', {
        textDocument: { uri: toFileUri(file) },
      });
      return normalizeDiagnostics(result.items);
    },
    async sendWillRenameFiles({ oldFile, newFile }) {
      const result = await sendRequest('workspace/willRenameFiles', {
        files: [{ oldUri: toFileUri(oldFile), newUri: toFileUri(newFile) }],
      });
      return normalizeRenameLocations(result);
    },
  };
}
