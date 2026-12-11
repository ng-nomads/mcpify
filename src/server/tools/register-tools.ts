/**
 * Registers every tool of the server.
 */
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { LibraryStore } from '../library-store.js';
import { registerDocsTools } from './docs-tools.js';
import { registerComponentTools } from './get-component-tool.js';
import { registerExamplesTool } from './get-examples-tool.js';
import { registerLibraryInfoTool } from './library-info-tool.js';
import { registerListTools } from './list-components-tool.js';
import type { ToolDefaults } from './tool-options.js';

/** The tool names, in the order that the server lists them. */
export const TOOL_NAMES = [
  'library_info',
  'list_components',
  'search_components',
  'get_component',
  'get_usage',
  'get_examples',
  'get_docs',
  'search_docs',
] as const;

/** Registers all tools. */
export function registerTools(server: McpServer, store: LibraryStore, mcpifyVersion: string, defaults: ToolDefaults): void {
  registerLibraryInfoTool(server, store, mcpifyVersion);
  registerListTools(server, store, defaults);
  registerComponentTools(server, store);
  registerExamplesTool(server, store);
  registerDocsTools(server, store);
}
