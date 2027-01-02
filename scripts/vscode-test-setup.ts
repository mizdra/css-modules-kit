import { execSync } from 'node:child_process';
// oxlint-disable-next-line no-restricted-imports
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');

export function mochaGlobalSetup() {
  // `vsce package` changes `packages/vscode`, so that it cannot be built again.
  if (process.env['EXTENSION_PATH'] !== undefined) return;
  execSync('vp run build', { stdio: 'inherit', cwd: root });
}
