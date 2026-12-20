import { PassThrough } from 'node:stream';
import { expect, test } from 'vite-plus/test';
import { createMessageConnection, StreamMessageReader, StreamMessageWriter } from 'vscode-jsonrpc/node';
import { CloseProjectRequest, InitializeRequest, OpenProjectRequest, TransformRequest } from './protocol.js';
import { runServer } from './server.js';

function startServer() {
  const input = new PassThrough();
  const output = new PassThrough();
  const done = runServer(input, output);
  const client = createMessageConnection(new StreamMessageReader(output), new StreamMessageWriter(input));
  client.listen();
  return { client, input, done };
}

test('responds to initialize with utf-16 encoding and cmk diagnostic source', async () => {
  const { client } = startServer();
  const result = await client.sendRequest(InitializeRequest, { positionEncodings: ['utf-8', 'utf-16'] });
  expect(result).toStrictEqual({ positionEncoding: 'utf-16', diagnosticSource: 'cmk' });
});

test('responds to openProject with no diagnostics when the options are valid', async () => {
  const { client } = startServer();
  const result = await client.sendRequest(OpenProjectRequest, {
    configFileName: '/tsconfig.json',
    projectHandle: 'p1',
    options: { dashedIdents: true },
    compilerOptions: {},
  });
  expect(result).toStrictEqual({});
});

test('responds to openProject with the diagnostics of invalid options', async () => {
  const { client } = startServer();
  const result = await client.sendRequest(OpenProjectRequest, {
    configFileName: '/tsconfig.json',
    projectHandle: 'p1',
    options: { dashedIdents: 'true' },
    compilerOptions: {},
  });
  expect(result).toStrictEqual({
    optionDiagnostics: [{ path: ['dashedIdents'], messageText: '`dashedIdents` must be a boolean.', code: 2 }],
  });
});

test('responds to transform with the transformed text', async () => {
  const { client } = startServer();
  await client.sendRequest(OpenProjectRequest, {
    configFileName: '/tsconfig.json',
    projectHandle: 'p1',
    compilerOptions: {},
  });
  const result = await client.sendRequest(TransformRequest, {
    fileName: '/a.css',
    content: '.a1 { color: red; }',
    projectHandle: 'p1',
  });
  expect(result).toStrictEqual({ text: 'export {};\n', mappings: [], diagnostics: [], extension: '.ts' });
});

test('transforms with the options of the project given by projectHandle', async () => {
  const { client } = startServer();
  for (const [projectHandle, dashedIdents] of [
    ['p1', true],
    ['p2', false],
  ] as const) {
    await client.sendRequest(OpenProjectRequest, {
      configFileName: `/${projectHandle}/tsconfig.json`,
      projectHandle,
      options: { dashedIdents },
      compilerOptions: {},
    });
  }
  const transform = async (projectHandle: string) =>
    client.sendRequest(TransformRequest, { fileName: '/a.module.css', content: '.a_1 { --a_2: red; }', projectHandle });
  expect((await transform('p1')).text).toContain(`'--a_2'`);
  expect((await transform('p2')).text).not.toContain(`'--a_2'`);
});

test('rejects transform after the project is closed', async () => {
  const { client } = startServer();
  await client.sendRequest(OpenProjectRequest, {
    configFileName: '/tsconfig.json',
    projectHandle: 'p1',
    compilerOptions: {},
  });
  await client.sendRequest(CloseProjectRequest, { projectHandle: 'p1' });
  await expect(
    client.sendRequest(TransformRequest, { fileName: '/a.module.css', content: '', projectHandle: 'p1' }),
  ).rejects.toThrow('The project `p1` is not opened.');
});

test('resolves when input ends', async () => {
  const { input, done } = startServer();
  input.end();
  await expect(done).resolves.toBeUndefined();
});

test('rejects when a malformed message is received', async () => {
  const { input, done } = startServer();
  input.write('Content-Type: application/json\r\n\r\n');
  await expect(done).rejects.toThrow();
});
