import { expect, test } from 'vite-plus/test';
import { buildTSConfigJSON } from '../src/test/builder.js';
import { fixtureDir, setupFixture } from './test-util/fixture.js';
import { DiagnosticSeverity, launchLanguageClient } from './test-util/language-client.js';

const client = await launchLanguageClient(fixtureDir);

test('reports parse-phase diagnostics on a CSS module', async () => {
  const { iff, getFileSpan } = await setupFixture({
    'tsconfig.json': buildTSConfigJSON(),
    'a.module.css': `@value;`,
  });
  await client.sendDidOpen([iff.paths['a.module.css']]);

  const diagnostics = await client.sendDocumentDiagnostic(iff.paths['a.module.css']);

  expect(diagnostics).toStrictEqual([
    {
      range: getFileSpan('a.module.css', '@value;').range,
      severity: DiagnosticSeverity.Error,
      code: 0,
      source: 'cmk',
      message: '`@value` is a invalid syntax.',
    },
  ]);
});
