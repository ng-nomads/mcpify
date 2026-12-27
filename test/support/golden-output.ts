/**
 * Writes the full output of mcpify for one set of sources as text: the
 * `inspect` report, the JSON model and the text of every tool call. A golden
 * test compares this text with a checked-in file.
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { fileURLToPath } from 'node:url';
import { formatReport } from '../../src/cli/run-inspect.js';
import { collectLibrary, type CollectOptions } from '../../src/collect/collect-library.js';
import type { LibraryModel } from '../../src/model/library-model.js';
import { createServer } from '../../src/server/create-server.js';

const FIXTURES = fileURLToPath(new URL('../fixtures', import.meta.url));

/** Replaces the absolute fixture path, so the text is the same on each machine. */
export const hidePaths = (text: string): string => text.split(FIXTURES).join('<fixtures>');

/** Returns the golden text of one library. */
export async function writeGoldenText(options: CollectOptions): Promise<string> {
  const model = collectLibrary(options);
  const parts = [`# inspect\n${formatReport(model)}`, `# json\n${JSON.stringify(model, null, 2)}`];
  parts.push(...(await callAllTools(model)));
  return hidePaths(parts.join('\n\n'));
}

async function callAllTools(model: LibraryModel): Promise<string[]> {
  const { server } = createServer([() => model], '0.0.0-golden');
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'golden', version: '0.0.0' });
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
  const texts: string[] = [];
  for (const [name, args] of listCalls(model)) texts.push(`# ${name} ${JSON.stringify(args)}\n${await callText(client, name, args)}`);
  await client.close();
  return texts;
}

function listCalls(model: LibraryModel): Array<[string, Record<string, unknown>]> {
  const calls: Array<[string, Record<string, unknown>]> = [
    ['library_info', {}],
    ['list_components', { kind: 'all', includeInternal: true }],
    ['search_components', { query: 'button' }],
    ['get_examples', { limit: 30 }],
    ['get_docs', {}],
    ['search_docs', { query: 'card' }],
  ];
  for (const apiItem of model.items) {
    const name = apiItem.importPath ? `${apiItem.importPath}#${apiItem.name}` : apiItem.name;
    calls.push(['get_component', { name, detail: 'short' }], ['get_component', { name, detail: 'full' }]);
    calls.push(['get_usage', { name }], ['get_examples', { name, limit: 30 }]);
  }
  return calls;
}

async function callText(client: Client, name: string, args: Record<string, unknown>): Promise<string> {
  const result = await client.callTool({ name, arguments: args });
  const content = result.content as Array<{ text?: string }>;
  return content.map((part) => part.text ?? '').join('\n');
}
