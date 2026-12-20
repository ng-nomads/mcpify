/**
 * Tools `list_components` and `search_components`.
 */
import { hasItemId } from '../../model/item-id.js';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { ANGULAR_KINDS, type ApiItem, type LibraryModel } from '../../model/library-model.js';
import { isInternalItem } from '../../model/internal-entry-point.js';
import { formatItemLine } from '../format/format-item.js';
import { runTool, toToolResult } from '../format/format-result.js';
import type { LibraryStore } from '../library-store.js';
import { buildSearchRecords, searchRecords } from '../search/search-records.js';
import { READ_ONLY_ANNOTATIONS, REFERENCE_NOTE, includeInternalField, libraryField, limitField, type ToolDefaults } from './tool-options.js';

const KIND_VALUES = ['angular', 'all', 'component', 'directive', 'pipe', 'service', 'ngmodule', 'class', 'function', 'constant', 'type'] as const;

/** Registers `list_components` and `search_components`. */
export function registerListTools(server: McpServer, store: LibraryStore, defaults: ToolDefaults): void {
  registerListComponentsTool(server, store, defaults);
  registerSearchComponentsTool(server, store, defaults);
}

function registerListComponentsTool(server: McpServer, store: LibraryStore, defaults: ToolDefaults): void {
  server.registerTool(
    'list_components',
    {
      title: 'List components',
      description: `List the public API of the library: one line per item with kind, selector, import path and summary. Default: Angular items (components, directives, pipes, services, NgModules), without internal entry points (private, testing). ${REFERENCE_NOTE}`,
      inputSchema: {
        library: libraryField,
        kind: z.enum(KIND_VALUES).optional().describe('"angular" (default), "all", or one kind.'),
        entryPoint: z.string().max(300).optional().describe('Only items from this import path, for example "@acme/ui/button".'),
        limit: limitField(200, 1000),
        includeInternal: includeInternalField,
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    ({ library, kind, entryPoint, limit, includeInternal }) =>
      runTool(() => {
        const models = store.getLibraries(library);
        const sections = models.map((model) => {
          const matching = model.items.filter((apiItem) => matchesKind(apiItem, kind ?? 'angular') && (!entryPoint || apiItem.importPath === entryPoint));
          const showInternal = includeInternal ?? defaults.includeInternal;
          const items = showInternal ? matching : matching.filter((apiItem) => !isInternalItem(apiItem, model.name));
          const shown = items.slice(0, limit ?? 200);
          const more = items.length > shown.length ? `\n(${items.length - shown.length} more. Use kind, entryPoint or limit.)` : '';
          const hidden = matching.length - items.length;
          const hiddenNote = hidden > 0 ? `\n(${hidden} items of internal entry points hidden. Use includeInternal: true.)` : '';
          return `# ${model.name} (${items.length} items)\n${shown.map(formatItemLine).join('\n') || 'No items.'}${more}${hiddenNote}`;
        });
        return toToolResult(models, sections.join('\n\n'), 'Use kind, entryPoint or a smaller limit.');
      }),
  );
}

function registerSearchComponentsTool(server: McpServer, store: LibraryStore, defaults: ToolDefaults): void {
  server.registerTool(
    'search_components',
    {
      title: 'Search components',
      description: `Find components, directives, pipes, services and other exports by words in the name, selector, inputs or description. Internal entry points (private, testing) are hidden by default. ${REFERENCE_NOTE}`,
      inputSchema: { query: z.string().min(1).max(200), library: libraryField, limit: limitField(10, 50), includeInternal: includeInternalField },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    ({ query, library, limit, includeInternal }) =>
      runTool(() => {
        const models = store.getLibraries(library);
        const visibleModels = (includeInternal ?? defaults.includeInternal) ? models : models.map(withoutInternalItems);
        const records = visibleModels.flatMap((model) => buildSearchRecords(model, ['item']));
        const hits = searchRecords(records, query, limit ?? 10);
        const lines = hits.map((hit) => {
          const model = models.find((candidate) => candidate.name === hit.record.library)!;
          const apiItem = model.items.find((candidate) => hasItemId(candidate, hit.record.id))!;
          return `${formatItemLine(apiItem)}${models.length > 1 ? ` [${model.name}]` : ''}`;
        });
        return toToolResult(models, lines.length > 0 ? lines.join('\n') : `No match for "${query}".`);
      }),
  );
}

/** Returns a copy of the model without the items of internal entry points. */
function withoutInternalItems(model: LibraryModel): LibraryModel {
  return { ...model, items: model.items.filter((apiItem) => !isInternalItem(apiItem, model.name)) };
}

function matchesKind(apiItem: ApiItem, kind: (typeof KIND_VALUES)[number]): boolean {
  if (kind === 'all') return true;
  if (kind === 'angular') return (ANGULAR_KINDS as readonly string[]).includes(apiItem.kind);
  return apiItem.kind === kind;
}
