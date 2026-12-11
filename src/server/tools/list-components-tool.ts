/**
 * Tools `list_components` and `search_components`.
 */
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { ANGULAR_KINDS, type ApiItem } from '../../model/library-model.js';
import { formatItemLine } from '../format/format-item.js';
import { runTool, toToolResult } from '../format/format-result.js';
import type { LibraryStore } from '../library-store.js';
import { buildSearchRecords, searchRecords } from '../search/search-records.js';
import { READ_ONLY_ANNOTATIONS, REFERENCE_NOTE, libraryField, limitField } from './tool-options.js';

const KIND_VALUES = ['angular', 'all', 'component', 'directive', 'pipe', 'service', 'ngmodule', 'class', 'function', 'constant', 'type'] as const;

/** Registers `list_components` and `search_components`. */
export function registerListTools(server: McpServer, store: LibraryStore): void {
  registerListComponentsTool(server, store);
  registerSearchComponentsTool(server, store);
}

function registerListComponentsTool(server: McpServer, store: LibraryStore): void {
  server.registerTool(
    'list_components',
    {
      title: 'List components',
      description: `List the public API of the library: one line per item with kind, selector, import path and summary. Default: Angular items (components, directives, pipes, services, NgModules). ${REFERENCE_NOTE}`,
      inputSchema: {
        library: libraryField,
        kind: z.enum(KIND_VALUES).optional().describe('"angular" (default), "all", or one kind.'),
        entryPoint: z.string().max(300).optional().describe('Only items from this import path, for example "@acme/ui/button".'),
        limit: limitField(200, 1000),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    ({ library, kind, entryPoint, limit }) =>
      runTool(() => {
        const models = store.getLibraries(library);
        const sections = models.map((model) => {
          const items = model.items.filter((apiItem) => matchesKind(apiItem, kind ?? 'angular') && (!entryPoint || apiItem.importPath === entryPoint));
          const shown = items.slice(0, limit ?? 200);
          const more = items.length > shown.length ? `\n(${items.length - shown.length} more. Use kind, entryPoint or limit.)` : '';
          return `# ${model.name} (${items.length} items)\n${shown.map(formatItemLine).join('\n') || 'No items.'}${more}`;
        });
        return toToolResult(models, sections.join('\n\n'), 'Use kind, entryPoint or a smaller limit.');
      }),
  );
}

function registerSearchComponentsTool(server: McpServer, store: LibraryStore): void {
  server.registerTool(
    'search_components',
    {
      title: 'Search components',
      description: `Find components, directives, pipes, services and other exports by words in the name, selector, inputs or description. ${REFERENCE_NOTE}`,
      inputSchema: { query: z.string().min(1).max(200), library: libraryField, limit: limitField(10, 50) },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    ({ query, library, limit }) =>
      runTool(() => {
        const models = store.getLibraries(library);
        const records = models.flatMap((model) => buildSearchRecords(model, ['item']));
        const hits = searchRecords(records, query, limit ?? 10);
        const lines = hits.map((hit) => {
          const model = models.find((candidate) => candidate.name === hit.record.library)!;
          const apiItem = model.items.find((candidate) => candidate.name === hit.record.id)!;
          return `${formatItemLine(apiItem)}${models.length > 1 ? ` [${model.name}]` : ''}`;
        });
        return toToolResult(models, lines.length > 0 ? lines.join('\n') : `No match for "${query}".`);
      }),
  );
}

function matchesKind(apiItem: ApiItem, kind: (typeof KIND_VALUES)[number]): boolean {
  if (kind === 'all') return true;
  if (kind === 'angular') return (ANGULAR_KINDS as readonly string[]).includes(apiItem.kind);
  return apiItem.kind === kind;
}
