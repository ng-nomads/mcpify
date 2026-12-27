/**
 * Calls the tools of an in-memory mcpify server for one model.
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type { LibraryModel } from '../../src/model/library-model.js';
import { createServer } from '../../src/server/create-server.js';

/** A function that calls one tool and returns its text. */
export type CallTool = (name: string, args?: Record<string, unknown>) => Promise<string>;

/** Connects a client to a new server for the model. Call `close` at the end. */
export async function connectTools(model: LibraryModel): Promise<{ callTool: CallTool; close: () => Promise<void> }> {
  const { server } = createServer([() => model], '0.0.0-golden');
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'mcpify-test', version: '0.0.0' });
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
  const callTool: CallTool = async (name, args = {}) => {
    const result = await client.callTool({ name, arguments: args });
    return (result.content as Array<{ text?: string }>).map((part) => part.text ?? '').join('\n');
  };
  return { callTool, close: () => client.close() };
}
