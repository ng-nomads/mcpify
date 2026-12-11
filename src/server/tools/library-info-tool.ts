/**
 * Tool `library_info`: name, version, entry points, sources and counts.
 */
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { LibraryModel } from '../../model/library-model.js';
import { runTool, toToolResult } from '../format/format-result.js';
import type { LibraryStore } from '../library-store.js';
import { READ_ONLY_ANNOTATIONS, REFERENCE_NOTE, libraryField } from './tool-options.js';

/** Registers `library_info`. */
export function registerLibraryInfoTool(server: McpServer, store: LibraryStore, mcpifyVersion: string): void {
  server.registerTool(
    'library_info',
    {
      title: 'Library info',
      description: `Name, version, Angular version, entry points (import paths), counts per kind and the docs sources found for each served Angular library. Call it first. ${REFERENCE_NOTE}`,
      inputSchema: { library: libraryField },
      annotations: READ_ONLY_ANNOTATIONS,
    },
    ({ library }) =>
      runTool(() => {
        const models = store.getLibraries(library);
        const errors = store.getErrors().map((error) => `Load error: ${error}`);
        const body = [...models.map(formatLibrary), ...errors, `Served by @ng-nomads/mcpify ${mcpifyVersion}.`].join('\n\n');
        return toToolResult(models, body);
      }),
  );
}

function formatLibrary(model: LibraryModel): string {
  const counts = new Map<string, number>();
  for (const apiItem of model.items) counts.set(apiItem.kind, (counts.get(apiItem.kind) ?? 0) + 1);
  const lines = [`# ${model.name}${model.version ? ` ${model.version}` : ''}`];
  if (model.description) lines.push(model.description);
  if (model.angularVersion) lines.push(`Angular (peer): ${model.angularVersion}`);
  lines.push(`Entry points: ${model.entryPoints.map((entry) => entry.importPath).join(', ') || 'unknown'}`);
  lines.push(`Items: ${[...counts].map(([kind, count]) => `${count} ${kind}`).join(', ') || 'none'}`);
  lines.push(`Examples: ${model.examples.length}. Docs pages: ${model.pages.map((page) => page.id).slice(0, 30).join(', ') || 'none'}.`);
  lines.push('Sources:');
  for (const report of model.sources) {
    const counts = Object.entries(report.counts).filter(([, value]) => value > 0).map(([key, value]) => `${key} ${value}`);
    lines.push(`- ${report.source}: ${report.found ? 'found' : 'not found'}${counts.length > 0 ? ` (${counts.join(', ')})` : ''}`);
    for (const note of report.notes) lines.push(`  - ${note}`);
  }
  return lines.join('\n');
}
