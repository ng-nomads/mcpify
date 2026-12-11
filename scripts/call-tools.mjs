#!/usr/bin/env node
/**
 * Starts `mcpify` over stdio with the MCP SDK client and calls tools.
 * A manual check against a real app. It prints each tool result.
 *
 * Usage: node scripts/call-tools.mjs --root <app folder> --package <name> [--docs <dir>] -- <tool> '<json args>' ...
 * Example: node scripts/call-tools.mjs --root ../my-app --package @acme/ui -- library_info '{}' get_component '{"name":"acme-button"}'
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'node:url';

const mainScript = fileURLToPath(new URL('../dist/cli/main.js', import.meta.url));
const separator = process.argv.indexOf('--');
const serverArgs = separator >= 0 ? process.argv.slice(2, separator) : process.argv.slice(2);
const toolArgs = separator >= 0 ? process.argv.slice(separator + 1) : ['library_info', '{}'];
const maxPrintLength = Number(process.env.MCPIFY_PRINT_LIMIT ?? 3000);

async function callTools() {
  const client = new Client({ name: 'mcpify-script', version: '0.0.0' });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [mainScript, ...serverArgs], stderr: 'inherit' }));
  const { tools } = await client.listTools();
  console.log(`tools: ${tools.map((tool) => tool.name).join(', ')}\n`);
  for (let index = 0; index < toolArgs.length; index += 2) {
    const name = toolArgs[index];
    const args = JSON.parse(toolArgs[index + 1] ?? '{}');
    const started = Date.now();
    const result = await client.callTool({ name, arguments: args });
    const text = result.content.map((part) => part.text).join('\n');
    const cut = text.length > maxPrintLength ? `${text.slice(0, maxPrintLength)}\n… (${text.length} characters)` : text;
    console.log(`=== ${name} ${JSON.stringify(args)} (${Date.now() - started} ms${result.isError ? ', error' : ''})\n${cut}\n`);
  }
  await client.close();
}

callTools().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
