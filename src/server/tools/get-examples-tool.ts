/**
 * Tool `get_examples`: stories and examples with code for one item.
 */
import { isExampleOf } from '../../model/item-id.js';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Example, LibraryModel } from '../../model/library-model.js';
import { runTool, toToolResult, wrapLibraryText } from '../format/format-result.js';
import type { LibraryStore } from '../library-store.js';
import { notFound } from './get-component-tool.js';
import { READ_ONLY_ANNOTATIONS, REFERENCE_NOTE, libraryField, limitField } from './tool-options.js';
import { z } from 'zod';

/** Registers `get_examples`. */
export function registerExamplesTool(server: McpServer, store: LibraryStore): void {
  server.registerTool(
    'get_examples',
    {
      title: 'Get examples',
      description: `Examples and stories (Storybook, neo-docs, Compodoc, JSDoc @example) with their template and code. Without a name: the list of all examples. ${REFERENCE_NOTE}`,
      inputSchema: {
        name: z.string().max(200).optional().describe('Class name, selector or pipe name. Leave out to list all examples.'),
        library: libraryField,
        limit: limitField(5, 30),
      },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    ({ name, library, limit }) =>
      runTool(() => {
        if (!name) return listExamples(store.getLibraries(library));
        const found = store.findItem(name, library);
        if (!found) return notFound(store, name, library);
        const examples = found.model.examples.filter((example) => isExampleOf(example, found.apiItem));
        if (examples.length === 0) {
          return toToolResult([found.model], `No examples for ${found.apiItem.name}. Use get_usage for a usage made from the API.`);
        }
        const shown = examples.slice(0, limit ?? 5);
        const more = examples.length > shown.length ? `\n\n(${examples.length - shown.length} more. Use a larger limit.)` : '';
        return toToolResult([found.model], `${shown.map(formatExample).join('\n\n')}${more}`, 'Use a smaller limit.');
      }),
  );
}

function listExamples(models: LibraryModel[]) {
  const lines = models.flatMap((model) =>
    model.examples.slice(0, 300).map((example) => `- ${example.title}${example.itemName ? ` (${example.itemName})` : ''}${example.html || example.ts ? '' : ' [no code]'}`),
  );
  return toToolResult(models, lines.length > 0 ? lines.join('\n') : 'No examples found. Use get_usage for a usage made from the API.');
}

function formatExample(example: Example): string {
  const lines = [`## ${example.title}`, `Source: ${example.source}.`];
  if (example.description) lines.push(wrapLibraryText(example.description));
  if (example.html) lines.push('```html', example.html, '```');
  if (example.ts) lines.push('```ts', example.ts, '```');
  if (example.scss) lines.push('```scss', example.scss, '```');
  return lines.join('\n');
}
