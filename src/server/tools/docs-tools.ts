/**
 * Tools `get_docs` and `search_docs`: docs pages as plain text and a
 * full-text search over pages, item descriptions and examples.
 */
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { LibraryModel } from '../../model/library-model.js';
import { runTool, toErrorResult, toToolResult, wrapLibraryText } from '../format/format-result.js';
import type { LibraryStore } from '../library-store.js';
import { buildSearchRecords, searchRecords } from '../search/search-records.js';
import { READ_ONLY_ANNOTATIONS, REFERENCE_NOTE, libraryField, limitField } from './tool-options.js';

/** Registers `get_docs` and `search_docs`. */
export function registerDocsTools(server: McpServer, store: LibraryStore): void {
  registerGetDocsTool(server, store);
  registerSearchDocsTool(server, store);
}

function registerGetDocsTool(server: McpServer, store: LibraryStore): void {
  server.registerTool(
    'get_docs',
    {
      title: 'Get docs',
      description: `Plain docs text: one page by id (README, guide, MDX page) or the description and pages of one item. With neither: the list of pages. ${REFERENCE_NOTE}`,
      inputSchema: {
        name: z.string().max(200).optional().describe('Class name, selector or pipe name of an item.'),
        page: z.string().max(200).optional().describe('Page id from library_info or search_docs, for example "readme".'),
        library: libraryField,
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    ({ name, page, library }) =>
      runTool(() => {
        const models = store.getLibraries(library);
        if (page) return readPage(models, page);
        if (name) return readItemDocs(store, name, library);
        const lines = models.flatMap((model) => model.pages.map((entry) => `- ${entry.id}: ${entry.title}${entry.itemName ? ` (${entry.itemName})` : ''}`));
        return toToolResult(models, lines.length > 0 ? lines.join('\n') : 'No docs pages found.');
      }),
  );
}

function registerSearchDocsTool(server: McpServer, store: LibraryStore): void {
  server.registerTool(
    'search_docs',
    {
      title: 'Search docs',
      description: `Full-text search over docs pages, item descriptions and examples. Returns ids for get_docs, get_component and get_examples, with a short snippet. ${REFERENCE_NOTE}`,
      inputSchema: { query: z.string().min(1).max(200), library: libraryField, limit: limitField(10, 50) },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    ({ query, library, limit }) =>
      runTool(() => {
        const models = store.getLibraries(library);
        const records = models.flatMap((model) => buildSearchRecords(model, ['page', 'item', 'example']));
        const hits = searchRecords(records, query, limit ?? 10);
        if (hits.length === 0) return toToolResult(models, `No match for "${query}".`);
        const tools = { page: 'get_docs page', item: 'get_component name', example: 'get_examples name' };
        const lines = hits.map((hit) => `- [${hit.record.type}] ${hit.record.title} (${tools[hit.record.type]}: "${hit.record.id}")${hit.snippet ? `\n  ${hit.snippet}` : ''}`);
        return toToolResult(models, wrapLibraryText(lines.join('\n')));
      }),
  );
}

function readPage(models: LibraryModel[], pageId: string) {
  for (const model of models) {
    const page = model.pages.find((entry) => entry.id === pageId);
    if (page) return toToolResult([model], `# ${page.title}\nSource: ${page.source}${page.file ? ` (${page.file})` : ''}.\n\n${wrapLibraryText(page.text)}`, 'The page is long; use search_docs to find the part you need.');
  }
  return toErrorResult(`No page "${pageId}". Call get_docs without arguments for the list.`);
}

function readItemDocs(store: LibraryStore, name: string, library?: string) {
  const found = store.findItem(name, library);
  if (!found) return toErrorResult(`No item "${name}". Use search_components.`);
  const { model, apiItem } = found;
  const pages = model.pages.filter((page) => page.itemName === apiItem.name);
  const parts = [`# ${apiItem.name}`, wrapLibraryText(apiItem.description ?? 'No description.')];
  for (const page of pages) parts.push(`## ${page.title} (page "${page.id}")`, wrapLibraryText(page.text));
  return toToolResult([model], parts.join('\n\n'), 'Ask for one page with the page argument.');
}
