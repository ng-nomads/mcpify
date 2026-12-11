/**
 * Command `serve` (default): an MCP server over stdio for each `--package`.
 */
import { collectLibrary } from '../collect/collect-library.js';
import { startStdioServer } from '../server/create-server.js';
import type { CliOptions } from './read-cli-options.js';

/** Starts the server. Without `--package`, it serves the library of `--dist`. */
export async function runServe(options: CliOptions, mcpifyVersion: string): Promise<void> {
  if (options.packages.length === 0 && !options.dist) {
    throw new Error('Give at least one --package <name> (or --dist <dir>). Run "mcpify help".');
  }
  const loaders = options.packages.map((packageName) => () =>
    collectLibrary({ packageName, root: options.root, docsDirs: options.docs }),
  );
  if (options.dist) loaders.push(() => collectLibrary({ packageFolder: options.dist, docsDirs: options.docs }));
  await startStdioServer(loaders, mcpifyVersion, { includeInternal: options.isIncludeInternal });
}
