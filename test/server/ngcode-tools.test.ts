/**
 * Criterion 20: `get_component` shows template slots and signals, and
 * `get_examples` serves the ngcode states with their code.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { collectLibrary } from '../../src/collect/collect-library.js';
import type { ApiItem, LibraryModel } from '../../src/model/library-model.js';
import { writeTemplateSlots } from '../../src/server/format/format-template-slots.js';
import { connectTools, type CallTool } from '../support/call-tool.js';
import { CONSUMER_APP, NGCODE_DOCS, STORYBOOK_DOCS } from '../support/fixture-paths.js';

const model = collectLibrary({ packageName: '@acme/ui', root: CONSUMER_APP, docsDirs: [STORYBOOK_DOCS, NGCODE_DOCS] });
let callTool: CallTool;
let close: () => Promise<void>;

beforeAll(async () => ({ callTool, close } = await connectTools(model)));
afterAll(() => close());

describe('tools with an ngcode manifest', () => {
  it('get_component shows the template slots and the public signals', async () => {
    const text = await callTool('get_component', { name: 'CardComponent' });
    expect(text).toContain('## Template slots (ng-template)\n- `<ng-template #footer let-value let-close="close">` context `CardFooterContext { $implicit: string; close: () => void }`: The footer template.');
    expect(text).toContain('## Public signals\n- `expanded`: `boolean` (writable)');
    expect(text).toContain('exportAs: acmeCard');
    expect(text).toContain('Sources: package, ngcode.');
  });

  it('get_examples serves a ready state with HTML, TS and SCSS', async () => {
    const text = await callTool('get_examples', { name: 'ButtonComponent' });
    expect(text).toContain('## Components/Button / Primary\nSource: ngcode.');
    expect(text).toContain('```html\n<acme-button label="Save"></acme-button>\n```');
    expect(text).toContain('```scss\n.host { display: block; }\n```');
    expect(text).not.toContain('Dynamic');
  });

  it('the example list has the states', async () => {
    expect(await callTool('get_examples', {})).toContain('- Components/Card / With footer (CardComponent)');
  });
});

describe('writeTemplateSlots', () => {
  const item = (templateSlots: ApiItem['templateSlots']) => ({ ...model.items[0]!, templateSlots });

  it('uses the attribute of a directive selector, or names the directive', () => {
    const slot = { property: 'tip', locator: 'TooltipDirective', locatorKind: 'type' as const, multiple: true, context: [{ name: '$implicit', type: 'string' }] };
    expect(writeTemplateSlots(model, item([slot]), 'short')[2]).toBe('- `<ng-template acmeTooltip let-value>` (many) context `{ $implicit: string }`');
    const unknown = { property: 'row', locator: 'RowDirective', locatorKind: 'type' as const, required: true };
    expect(writeTemplateSlots(model, item([unknown]), 'short')[2]).toBe('- `<ng-template>` (required) found by `RowDirective`');
  });

  it('writes nothing for an item without template slots', () => {
    expect(writeTemplateSlots({ items: [] } as unknown as LibraryModel, item(undefined), 'full')).toEqual([]);
  });
});
