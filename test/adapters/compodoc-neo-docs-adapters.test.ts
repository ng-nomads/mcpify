import { describe, expect, it } from 'vitest';
import { compodocAdapter } from '../../src/adapters/compodoc/read-compodoc-source.js';
import { neoDocsAdapter } from '../../src/adapters/neo-docs/read-neo-docs-source.js';
import { COMPODOC_DOCS, NEO_DOCS_SITE } from '../support/fixture-paths.js';

describe('compodoc adapter', () => {
  const result = compodocAdapter.read({ docsDirs: [COMPODOC_DOCS] });
  const byName = (name: string) => result.items.find((candidate) => candidate.name === name)!;

  it('finds documentation.json', () => {
    expect(result.report.found).toBe(true);
    expect(result.report.counts).toMatchObject({ component: 2, pipe: 1, service: 1, examples: 1 });
  });

  it('maps components with plain text, unwrapped signal types and defaults', () => {
    const button = byName('ButtonComponent');
    expect(button).toMatchObject({ selector: 'acme-button', exportAs: ['acmeButton'], description: 'A button for the main actions of a screen.' });
    expect(button.inputs![0]).toMatchObject({ name: 'label', type: 'string', defaultValue: "'Save'", description: 'The text on the button.' });
    expect(button.outputs![0]).toMatchObject({ name: 'clicked', type: 'MouseEvent' });
  });

  it('maps services without private methods, and pipes', () => {
    expect(byName('NotifyService').methods).toEqual([
      { name: 'show', signature: 'show(text: string, duration?: number): void', description: 'Shows a message.' },
    ]);
    expect(byName('TruncatePipe')).toMatchObject({ kind: 'pipe', pipeName: 'acmeTruncate' });
  });

  it('turns @example tags into examples without HTML tags', () => {
    expect(result.examples[0]).toMatchObject({ itemName: 'ButtonComponent', html: '<acme-button label="Save" aria-label="Save the form"></acme-button>' });
  });

  it('finds nothing in a folder without Compodoc data', () => {
    expect(compodocAdapter.read({ docsDirs: [NEO_DOCS_SITE] }).report.found).toBe(false);
  });
});

describe('neo-docs adapter', () => {
  const result = neoDocsAdapter.read({ docsDirs: [NEO_DOCS_SITE], libraryName: '@acme/ui' });

  it('finds the data folder and skips non-public entries', () => {
    expect(result.report.found).toBe(true);
    expect(result.items.map((candidate) => candidate.name)).toEqual(['CardComponent', 'TruncatePipe']);
  });

  it('maps inputs, outputs and slots with their docs', () => {
    const card = result.items[0]!;
    expect(card.inputs![1]).toMatchObject({ name: 'elevation', type: '0 | 1 | 2 | 3', defaultValue: '1', api: 'decorator' });
    expect(card.slots).toEqual([
      { selector: 'acme-card-header', description: 'The header row, above the title.' },
      { selector: '*', description: 'The card body.' },
    ]);
  });

  it('maps examples to their item and pages to plain text without scripts', () => {
    expect(result.examples[0]).toMatchObject({ id: 'neo-docs-card-with-header', itemName: 'CardComponent' });
    const guide = result.pages.find((page) => page.id === 'guide-getting-started')!;
    expect(guide.text).toContain('npm install @acme/ui');
    expect(guide.text).not.toContain('alert');
    expect(result.pages.find((page) => page.itemName === 'CardComponent')!.text).toContain('Cards do not nest.');
  });
});
