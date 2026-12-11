/**
 * The `neo-docs` adapter. It reads the data folder that neo-docs builds:
 * entries (components and directives), pipes, examples, docs pages and guides.
 */
import { createEmptyResult, countItems, type SourceResult } from '../../model/source-result.js';
import { readJsonFile } from '../../shared/files/read-text-file.js';
import { toPlainText } from '../../shared/text/strip-html.js';
import type { AdapterContext, SourceAdapter } from '../source-adapter.js';
import { findNeoDocsData } from './find-neo-docs-data.js';
import { mapNeoDocsEntry, mapNeoDocsExample, readEntryPages, type NeoDocsEntry, type NeoDocsExample } from './map-neo-docs-entry.js';

interface NeoDocsLibrary {
  name?: string;
  version?: string;
  schemaVersion?: string;
  entries?: NeoDocsEntry[];
  pipes?: Array<{ className?: string; exportName?: string; pipeName?: string; isPublic?: boolean; doc?: string }>;
  examples?: NeoDocsExample[];
}

interface NeoDocsGuides {
  guides?: Array<{ slug?: string; title?: string; file?: string; html?: string }>;
}

/** Reads neo-docs data from the docs folders and the package folder. */
export const neoDocsAdapter: SourceAdapter = {
  source: 'neo-docs',
  read(context: AdapterContext): SourceResult {
    const folders = [...context.docsDirs, ...(context.packageDir ? [context.packageDir] : [])];
    const files = findNeoDocsData(folders, context.libraryName ?? context.packageJson?.name);
    const library = files ? readJsonFile<NeoDocsLibrary>(files.libraryFile) : undefined;
    if (!files || !library) return createEmptyResult('neo-docs');
    const result = createEmptyResult('neo-docs');
    result.report.found = true;
    result.report.locations.push(files.libraryFile, ...files.guidesFiles);
    result.report.notes.push(`neo-docs schema ${library.schemaVersion ?? 'unknown'}.`);
    result.library = { name: library.name, version: library.version };
    addEntries(result, library);
    addGuides(result, files.guidesFiles);
    result.report.counts = { ...countItems(result.items), examples: result.examples.length, pages: result.pages.length };
    return result;
  },
};

function addEntries(result: SourceResult, library: NeoDocsLibrary): void {
  const namesById = new Map<string, string>();
  for (const entry of library.entries ?? []) {
    const mapped = mapNeoDocsEntry(entry);
    if (!mapped) continue;
    if (entry.id) namesById.set(entry.id, mapped.name);
    result.items.push(mapped);
    result.pages.push(...readEntryPages(entry, mapped.name));
  }
  for (const pipe of library.pipes ?? []) {
    const name = pipe.exportName ?? pipe.className;
    if (!name || pipe.isPublic === false) continue;
    result.items.push({ name, kind: 'pipe', pipeName: pipe.pipeName, description: toPlainText(pipe.doc) });
  }
  for (const example of library.examples ?? []) {
    const mapped = mapNeoDocsExample(example, namesById);
    if (mapped) result.examples.push(mapped);
  }
}

function addGuides(result: SourceResult, guidesFiles: string[]): void {
  for (const file of guidesFiles) {
    const guides = readJsonFile<NeoDocsGuides>(file);
    for (const guide of guides?.guides ?? []) {
      const text = toPlainText(guide.html);
      if (!guide.slug || !text) continue;
      result.pages.push({ id: `guide-${guide.slug}`, title: guide.title ?? guide.slug, text, file: guide.file, source: 'neo-docs' });
    }
  }
}
