/**
 * Vitest global setup: builds `dist/` one time, because the end-to-end test
 * starts the real CLI (`dist/cli/main.js`) as a child process.
 */
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export default function buildOnce(): void {
  const require = createRequire(import.meta.url);
  const compiler = require.resolve('typescript/bin/tsc');
  const root = fileURLToPath(new URL('../..', import.meta.url));
  execFileSync(process.execPath, [compiler, '-p', 'tsconfig.build.json'], { cwd: root, stdio: 'inherit' });
}
