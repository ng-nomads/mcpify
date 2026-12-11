/**
 * The CLI flag --include-internal makes the list tools show internal entry points by default.
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { describe, expect, it } from 'vitest';
import { isInternalImportPath } from '../../src/model/internal-entry-point.js';
import { CONSUMER_APP, MAIN_SCRIPT } from '../support/fixture-paths.js';

describe('internal entry points', () => {
  it('match a private or testing segment after the package name only', () => {
    expect(isInternalImportPath('@angular/cdk/testing', '@angular/cdk')).toBe(true);
    expect(isInternalImportPath('@angular/cdk/testing/testbed', '@angular/cdk')).toBe(true);
    expect(isInternalImportPath('@angular/cdk/coercion/private', '@angular/cdk')).toBe(true);
    expect(isInternalImportPath('@angular/cdk/drag-drop', '@angular/cdk')).toBe(false);
    expect(isInternalImportPath('@acme/testing', '@acme/testing')).toBe(false);
    expect(isInternalImportPath('@acme/ui/testing-library', '@acme/ui')).toBe(false);
  });

  it('--include-internal shows them in list_components', async () => {
    const client = new Client({ name: 'mcpify-test', version: '0.0.0' });
    await client.connect(new StdioClientTransport({
      command: process.execPath,
      args: [MAIN_SCRIPT, '--package', '@acme/ui', '--root', CONSUMER_APP, '--include-internal'],
      stderr: 'pipe',
    }));
    const result = await client.callTool({ name: 'list_components', arguments: {} });
    const text = (result.content as Array<{ text: string }>).map((part) => part.text).join('\n');
    expect(text).toContain('AcmeTestHostDirective');
    expect(text).not.toContain('internal entry points hidden');
    await client.close();
  });
});
