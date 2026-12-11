#!/usr/bin/env node
/**
 * The `mcpify` command. Results go to stdout; errors go to stderr.
 * In `serve` mode stdout is the MCP channel, so nothing else is written to it.
 */
import { resolve } from 'node:path';
import { initLibrary } from '../author/init-library.js';
import { HELP_TEXT, readCliOptions, readMcpifyVersion } from './read-cli-options.js';
import { runBuild } from './run-build.js';
import { runConfig } from './run-config.js';
import { runInspect } from './run-inspect.js';
import { runServe } from './run-serve.js';

async function main(): Promise<void> {
  const options = readCliOptions(process.argv.slice(2));
  const version = readMcpifyVersion();
  switch (options.command) {
    case 'serve':
      return runServe(options, version);
    case 'inspect':
      return print(runInspect(options));
    case 'build':
      return print(runBuild(options));
    case 'config':
      return print(runConfig(options, version));
    case 'init':
      return print(initLibrary({ repoRoot: resolve(options.root), projectDir: options.project, isDryRun: options.isDryRun, mcpifyVersion: version }));
    case 'version':
      return print(version);
    case 'help':
      return print(HELP_TEXT);
  }
}

function print(text: string): void {
  process.stdout.write(`${text}\n`);
}

main().catch((error: unknown) => {
  process.stderr.write(`mcpify: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
