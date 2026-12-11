/**
 * Tools `get_component` and `get_usage`.
 */
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { writeUsage } from '../../usage/write-usage.js';
import { formatItem } from '../format/format-item.js';
import { runTool, toErrorResult, toToolResult } from '../format/format-result.js';
import type { LibraryStore } from '../library-store.js';
import { buildSearchRecords, searchRecords } from '../search/search-records.js';
import { READ_ONLY_ANNOTATIONS, REFERENCE_NOTE, itemNameField, libraryField } from './tool-options.js';

/** Registers `get_component` and `get_usage`. */
export function registerComponentTools(server: McpServer, store: LibraryStore): void {
  registerGetComponentTool(server, store);
  registerGetUsageTool(server, store);
}

function registerGetComponentTool(server: McpServer, store: LibraryStore): void {
  server.registerTool(
    'get_component',
    {
      title: 'Get component',
      description: `The full API of one item: import path, selector, inputs (type, default, required, signal or model), outputs, content slots, methods and docs. Works for components, directives, pipes, services, functions and types. ${REFERENCE_NOTE}`,
      inputSchema: {
        name: itemNameField,
        library: libraryField,
        detail: z.enum(['short', 'full']).optional().describe('"short" (default): one line per member. "full": all text and methods.'),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    ({ name, library, detail }) =>
      runTool(() => {
        const found = store.findItem(name, library);
        if (!found) return notFound(store, name, library);
        return toToolResult([found.model], formatItem(found.model, found.apiItem, detail ?? 'short'), 'Use detail "short".');
      }),
  );
}

function registerGetUsageTool(server: McpServer, store: LibraryStore): void {
  server.registerTool(
    'get_usage',
    {
      title: 'Get usage',
      description: 'A minimal, correct usage of one item, made from its API: the import, a standalone host component with the imports array, and a template with the required inputs and the given input values.',
      inputSchema: {
        name: itemNameField,
        library: libraryField,
        inputs: z.record(z.string(), z.unknown()).optional().describe('Input values by input name, for example {"label": "Save", "disabled": true}.'),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    ({ name, library, inputs }) =>
      runTool(() => {
        const found = store.findItem(name, library);
        if (!found) return notFound(store, name, library);
        const usage = writeUsage(found.model, found.apiItem, inputs ?? {});
        const unknownInputs = Object.keys(inputs ?? {}).filter((key) => !found.apiItem.inputs.some((input) => input.name === key || input.property === key));
        const notes = [...usage.notes, ...(unknownInputs.length > 0 ? [`Not inputs of ${found.apiItem.name}, ignored: ${unknownInputs.join(', ')}.`] : [])];
        const body = [`# Usage: ${found.apiItem.name}`, '', '```ts', usage.code, '```', ...notes.map((note) => `- ${note}`)].join('\n');
        return toToolResult([found.model], body);
      }),
  );
}

/** Returns a "not found" error with the closest names. */
export function notFound(store: LibraryStore, name: string, library?: string) {
  const models = store.getLibraries(library);
  const records = models.flatMap((model) => buildSearchRecords(model, ['item']));
  const close = searchRecords(records, name.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_]/g, ' '), 5).map((hit) => hit.record.id);
  const suggestion = close.length > 0 ? ` Close names: ${close.join(', ')}.` : ' Use list_components or search_components.';
  return toErrorResult(`No item "${name}" in ${models.map((model) => model.name).join(', ')}.${suggestion}`);
}
