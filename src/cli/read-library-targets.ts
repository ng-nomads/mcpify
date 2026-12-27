/**
 * Turns `--package`, `--dist` and `--docs` into one target per library,
 * each with its own docs folders.
 */
import { readPackageFolder } from '../collect/locate-package.js';
import { assignDocsFolders } from './assign-docs-folders.js';
import type { CliOptions } from './read-cli-options.js';

/** One library to collect. */
export interface LibraryTarget {
  name: string;
  packageName?: string;
  packageFolder?: string;
  docsDirs: string[];
}

/** Returns the targets. Throws when there is no library or a docs folder has no clear library. */
export function readLibraryTargets(options: CliOptions): LibraryTarget[] {
  if (options.packages.length === 0 && !options.dist) {
    throw new Error('Give at least one --package <name> (or --dist <dir>), or set MCPIFY_PACKAGE.');
  }
  const targets: LibraryTarget[] = options.packages.map((packageName) => ({ name: packageName, packageName, docsDirs: [] }));
  if (options.dist) {
    const name = readPackageFolder(options.dist).packageJson.name ?? options.dist;
    targets.push({ name, packageFolder: options.dist, docsDirs: [] });
  }
  const folders = assignDocsFolders(options.docs, targets.map((target) => target.name));
  for (const target of targets) target.docsDirs = folders.get(target.name) ?? [];
  return targets;
}
