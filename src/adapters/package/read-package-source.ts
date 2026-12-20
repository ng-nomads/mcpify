/**
 * The `package` adapter: the baseline that works for every library, also
 * when the authors wrote no docs. It reads the installed package only:
 * `package.json`, the `.d.ts` files, the FESM files and `README.md`.
 */
import { join } from 'node:path';
import { createEmptyResult, countItems, type SourceResult } from '../../model/source-result.js';
import { cleanText, truncateText } from '../../shared/text/clean-text.js';
import { findFirstFile, readTextFile } from '../../shared/files/read-text-file.js';
import type { AdapterContext, SourceAdapter } from '../source-adapter.js';
import { readDtsExports } from './declarations/read-dts-exports.js';
import { applyDefaults, applyFesmFacts, readFesmFacts } from './fesm/read-fesm-files.js';
import { readEntryPoints } from './read-entry-points.js';

/** The largest README text that is kept (200 KB). */
const MAX_README_LENGTH = 200_000;

/** Reads the installed package. */
export const packageAdapter: SourceAdapter = {
  source: 'package',
  read(context: AdapterContext): SourceResult {
    const { packageDir, packageJson } = context;
    if (!packageDir || !packageJson) return createEmptyResult('package', ['No package folder.']);
    const result = createEmptyResult('package');
    const entryPoints = readEntryPoints(packageDir, packageJson);
    result.library = {
      name: packageJson.name,
      version: packageJson.version,
      description: packageJson.description,
      angularVersion: packageJson.peerDependencies?.['@angular/core'],
      entryPoints,
    };
    result.report.locations.push(join(packageDir, 'package.json'));
    if (entryPoints.length === 0) {
      result.report.notes.push('No entry point with a .d.ts file in package.json.');
    } else {
      const api = readDtsExports(packageDir, entryPoints);
      const fesm = readFesmFacts(entryPoints);
      for (const partialItem of api.items) {
        applyFesmFacts(partialItem, fesm.find(partialItem.name, partialItem.importPath));
        for (const baseClass of partialItem.baseClasses ?? []) applyDefaults(partialItem, fesm.find(baseClass, partialItem.importPath));
      }
      result.items = api.items;
      result.examples = api.examples;
      result.report.notes.push(...api.notes);
      result.report.counts = { entryPoints: entryPoints.length, moduleFiles: fesm.fileCount, ...countItems(api.items) };
    }
    const readme = readReadme(packageDir);
    if (readme) {
      result.pages.push({ id: 'readme', title: 'README', text: readme.text, file: 'README.md', source: 'package' });
      result.report.locations.push(readme.path);
    }
    result.report.found = result.items.length > 0 || result.pages.length > 0;
    return result;
  },
};

function readReadme(packageDir: string): { path: string; text: string } | undefined {
  const path = findFirstFile(packageDir, ['README.md', 'readme.md', 'Readme.md', 'README.markdown', 'README']);
  const text = path ? readTextFile(path) : undefined;
  if (!path || !text) return undefined;
  return { path, text: truncateText(cleanText(text), MAX_README_LENGTH, '\n\n[README cut at 200 KB]') };
}
