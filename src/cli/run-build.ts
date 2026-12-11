/**
 * Command `build` (author mode): collects the model from the built package
 * and the docs in the repo, and writes the data file into the package.
 */
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { readDataFilePath } from '../adapters/shipped/read-shipped-source.js';
import { findLibraryProject } from '../author/find-library-project.js';
import { makePortableModel } from '../author/make-portable-model.js';
import { collectLibrary } from '../collect/collect-library.js';
import { readPackageFolder } from '../collect/locate-package.js';
import { resolveInside } from '../shared/files/read-text-file.js';
import { formatReport } from './run-inspect.js';
import { assignDocsFolders } from './assign-docs-folders.js';
import type { CliOptions } from './read-cli-options.js';

/** Writes the data file. Returns the text to print. */
export function runBuild(options: CliOptions): string {
  const repoRoot = realpathSync(resolve(options.root));
  const distDir = options.dist ? resolve(repoRoot, options.dist) : findLibraryProject(repoRoot, options.project).distDir;
  const location = readPackageFolder(distDir);
  const libraryName = location.packageJson.name ?? distDir;
  const assigned = assignDocsFolders(options.docs, [libraryName]).get(libraryName) ?? [];
  const docsDirs = assigned.length > 0 ? assigned.map((folder) => resolve(repoRoot, folder)) : [repoRoot];
  const model = collectLibrary({ packageFolder: location.packageDir, docsDirs, readShipped: false });
  const outFile = options.out ? resolve(repoRoot, options.out) : resolveInside(location.packageDir, readDataFilePath(location.packageJson));
  if (!outFile) throw new Error('The "mcpify.data" path in package.json is outside the package.');
  const portable = makePortableModel(model, location.packageDir, repoRoot);
  mkdirSync(dirname(outFile), { recursive: true });
  const json = JSON.stringify(portable);
  writeFileSync(outFile, `${json}\n`);
  const size = Math.round(json.length / 1024);
  const notes = [`Wrote ${relative(repoRoot, outFile) || outFile} (${size} KB).`];
  if (!location.packageJson.mcpify) {
    notes.push('Note: package.json has no "mcpify" field. mcpify still finds mcp/library.json, but run "mcpify init" to add the field.');
  }
  return [formatReport(portable), '', ...notes].join('\n');
}
