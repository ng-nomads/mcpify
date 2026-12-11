/**
 * Command `serve` (default): an MCP server over stdio for each `--package`.
 */
import { collectLibrary } from '../collect/collect-library.js';
import { startStdioServer } from '../server/create-server.js';
import { readLibraryTargets } from './read-library-targets.js';
import type { CliOptions } from './read-cli-options.js';

/** Starts the server. `--dist` adds the library of a built package folder. */
export async function runServe(options: CliOptions, mcpifyVersion: string): Promise<void> {
  const targets = readLibraryTargets(options);
  const loaders = targets.map((target) => () =>
    collectLibrary({ packageName: target.packageName, packageFolder: target.packageFolder, root: options.root, docsDirs: target.docsDirs }),
  );
  await startStdioServer(loaders, mcpifyVersion, { includeInternal: options.isIncludeInternal });
}
