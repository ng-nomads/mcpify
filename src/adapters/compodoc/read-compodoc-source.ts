/**
 * The `compodoc` adapter. It reads a Compodoc `documentation.json`.
 */
import { createEmptyResult, countItems, type SourceResult } from '../../model/source-result.js';
import { findFirstFile, isFolder, readJsonFile } from '../../shared/files/read-text-file.js';
import type { AdapterContext, SourceAdapter } from '../source-adapter.js';
import { mapCompodocEntry, readCompodocExamples, type CompodocEntry } from './map-compodoc-entry.js';

const DOCUMENTATION_CANDIDATES = [
  'documentation.json',
  'documentation/documentation.json',
  'docs/documentation.json',
  'compodoc/documentation.json',
  'dist/documentation.json',
];

/** The lists in `documentation.json` and the item kind of each. */
const KIND_LISTS = [
  ['components', 'component'],
  ['directives', 'directive'],
  ['pipes', 'pipe'],
  ['injectables', 'service'],
  ['modules', 'ngmodule'],
  ['classes', 'class'],
] as const;

/** Reads Compodoc data from the docs folders and the package folder. */
export const compodocAdapter: SourceAdapter = {
  source: 'compodoc',
  read(context: AdapterContext): SourceResult {
    const folders = [...context.docsDirs, ...(context.packageDir ? [context.packageDir] : [])];
    for (const folder of folders) {
      if (!isFolder(folder)) continue;
      const file = findFirstFile(folder, DOCUMENTATION_CANDIDATES);
      const json = file ? readJsonFile<Record<string, unknown>>(file) : undefined;
      if (!file || !json || !isCompodocJson(json)) continue;
      return toResult(file, json);
    }
    return createEmptyResult('compodoc');
  },
};

function isCompodocJson(json: Record<string, unknown>): boolean {
  return KIND_LISTS.some(([list]) => Array.isArray(json[list])) && !('entries' in json);
}

function toResult(file: string, json: Record<string, unknown>): SourceResult {
  const result = createEmptyResult('compodoc');
  result.report.found = true;
  result.report.locations.push(file);
  for (const [list, kind] of KIND_LISTS) {
    const entries = Array.isArray(json[list]) ? (json[list] as CompodocEntry[]) : [];
    for (const entry of entries) {
      const mapped = mapCompodocEntry(entry, kind);
      if (!mapped) continue;
      result.items.push(mapped);
      result.examples.push(...readCompodocExamples(entry));
    }
  }
  const readme = typeof json['readme'] === 'string' ? json['readme'] : undefined;
  if (readme) result.pages.push({ id: 'compodoc-readme', title: 'README (Compodoc)', text: readme, source: 'compodoc' });
  result.report.counts = { ...countItems(result.items), examples: result.examples.length };
  return result;
}
