import type { Readable, Writable } from 'node:stream';
import {
  createMessageConnection,
  ErrorCodes,
  ResponseError,
  StreamMessageReader,
  StreamMessageWriter,
} from 'vscode-jsonrpc/node';
import type { ContentMapperOptions } from './options.js';
import { parseOptions } from './options.js';
import type { InitializeResult, OpenProjectResult } from './protocol.js';
import { CloseProjectRequest, InitializeRequest, OpenProjectRequest, TransformRequest } from './protocol.js';
import { transformCSS } from './transformer.js';

/**
 * Starts a server that responds to the content mapper protocol.
 * @returns A promise that resolves when `input` closes, and rejects on a malformed message or a write failure.
 */
export async function runServer(input: Readable, output: Writable): Promise<void> {
  const connection = createMessageConnection(new StreamMessageReader(input), new StreamMessageWriter(output));

  connection.onRequest(InitializeRequest, (): InitializeResult => ({
    positionEncoding: 'utf-16',
    diagnosticSource: 'cmk',
  }));
  // The options of each opened project, keyed by its handle.
  const projects = new Map<string, ContentMapperOptions>();

  connection.onRequest(OpenProjectRequest, (params): OpenProjectResult => {
    const { options, diagnostics } = parseOptions(params.options);
    projects.set(params.projectHandle, options);
    return diagnostics.length > 0 ? { optionDiagnostics: diagnostics } : {};
  });
  connection.onRequest(CloseProjectRequest, (params) => {
    projects.delete(params.projectHandle);
    return null;
  });
  connection.onRequest(TransformRequest, (params) => {
    const options = projects.get(params.projectHandle);
    if (options === undefined) {
      throw new ResponseError(ErrorCodes.InvalidParams, `The project \`${params.projectHandle}\` is not opened.`);
    }
    return { ...transformCSS(params.fileName, params.content, options), extension: '.ts' };
  });

  const { promise, resolve, reject } = Promise.withResolvers<void>();
  connection.onClose(() => resolve());
  connection.onError(([error]) => reject(error));
  connection.listen();
  return promise;
}
