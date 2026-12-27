/**
 * Criteria 19 and 20: the package stays the authority for the API; the ngcode
 * manifest adds states, template slots and signals, and fills gaps.
 */
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { collectLibrary } from '../../src/collect/collect-library.js';
import { ACME_PACKAGE, CONSUMER_APP, NEO_DOCS_SITE, NGCODE_DOCS, STORYBOOK_DOCS } from '../support/fixture-paths.js';

const model = collectLibrary({ packageName: '@acme/ui', root: CONSUMER_APP, docsDirs: [STORYBOOK_DOCS, NGCODE_DOCS] });
const byName = (name: string, from = model) => from.items.find((candidate) => candidate.name === name)!;

describe('field priority with an ngcode manifest (criterion 19)', () => {
  it('keeps the package API: names, types, required and text', () => {
    const button = byName('ButtonComponent');
    expect(button.sources).toEqual(['package', 'ngcode', 'storybook']);
    expect(button.description).toBe('A button for the main actions of a screen.');
    expect(button.exportAs).toEqual(['acmeButton']);
    expect(button.fieldSources).toMatchObject({ description: 'package', exportAs: 'package', selector: 'package' });
    expect(button.inputs.find((input) => input.name === 'label')).toMatchObject({ type: 'string', description: 'The text on the button.' });
    expect(button.inputs.find((input) => input.name === 'aria-label')).toMatchObject({ required: true, sources: ['package', 'ngcode', 'storybook'] });
    expect(button.inputs.some((input) => input.name === 'secretInput')).toBe(false);
  });

  it('fills gaps: exportAs and slot descriptions that the package does not have', () => {
    const card = byName('CardComponent');
    expect(card.exportAs).toEqual(['acmeCard']);
    expect(card.fieldSources['exportAs']).toBe('ngcode');
    expect(card.slots).toEqual([
      { selector: 'acme-card-header', description: 'Extra header content.' },
      { selector: '*', description: 'The body of the card.' },
    ]);
  });

  it('keeps a slot description of an earlier docs source', () => {
    const withNeoDocs = collectLibrary({ packageName: '@acme/ui', root: CONSUMER_APP, docsDirs: [NEO_DOCS_SITE, NGCODE_DOCS] });
    expect(byName('CardComponent', withNeoDocs).slots[0]).toEqual({ selector: 'acme-card-header', description: 'The header row, above the title.' });
  });

  it('adds template slots (with the context type) and public signals', () => {
    const card = byName('CardComponent');
    expect(card.templateSlots).toEqual([
      {
        property: 'footer', locator: "'footer'", locatorKind: 'ref', multiple: false, required: false,
        contextType: 'CardFooterContext', context: [{ name: '$implicit', type: 'string' }, { name: 'close', type: '() => void' }],
        description: 'The footer template.',
      },
    ]);
    expect(card.signals).toEqual([{ name: 'expanded', type: 'boolean', writable: true }]);
    expect(card.fieldSources).toMatchObject({ templateSlots: 'ngcode', signals: 'ngcode' });
    expect(byName('ButtonComponent').signals).toEqual([{ name: 'classes', type: 'string', writable: false, description: 'The CSS classes of the host.' }]);
    expect(byName('TooltipDirective').templateSlots).toBeUndefined();
  });

  it('drops a manifest component that is not in the public API', () => {
    expect(model.items.some((candidate) => candidate.name === 'GhostComponent')).toBe(false);
  });

  it('without a package, the manifest gives the API', () => {
    const docsOnly = collectLibrary({ docsDirs: [NGCODE_DOCS] });
    const button = byName('ButtonComponent', docsOnly);
    expect(button).toMatchObject({ kind: 'component', selector: 'acme-button', importPath: '@acme/ui', exportAs: ['acmeBtn'] });
    expect(button.inputs.map((input) => input.name)).toEqual(['label', 'aria-label', 'secretInput']);
    expect(button.inputs[0]).toMatchObject({ type: 'string | null', defaultValue: "'Button'", api: 'signal', sources: ['ngcode'] });
  });
});

describe('states become examples (criterion 20)', () => {
  const ngcodeExamples = model.examples.filter((example) => example.source === 'ngcode');

  it('makes an example of each ready state, with HTML, TS and SCSS', () => {
    expect(ngcodeExamples.map((example) => example.id)).toEqual(['components-button--primary', 'components-card--with-footer']);
    expect(ngcodeExamples[0]).toMatchObject({
      title: 'Components/Button / Primary',
      itemName: 'ButtonComponent',
      description: 'The main action.',
      html: '<acme-button label="Save"></acme-button>',
      scss: '.host { display: block; }',
      args: { label: 'Save' },
    });
    expect(ngcodeExamples[0]!.ts).toContain("import { ButtonComponent } from '@acme/ui';");
  });

  it('skips computed and none states', () => {
    const ids = model.examples.map((example) => example.id);
    expect(ids).not.toContain('components-button--dynamic');
    expect(ids).not.toContain('components-button--empty');
  });

  it('replaces the Storybook story with the same id, and keeps the other stories', () => {
    expect(model.examples.filter((example) => example.id === 'components-button--primary').map((example) => example.source)).toEqual(['ngcode']);
    expect(model.examples.some((example) => example.source === 'storybook' && example.itemName === 'ButtonComponent')).toBe(true);
  });
});

describe('the data file of mcpify build', () => {
  it('keeps the template slots, the signals and the state examples for consumers', () => {
    const packageDir = join(mkdtempSync(join(tmpdir(), 'mcpify-ngcode-data-')), 'ui');
    cpSync(ACME_PACKAGE, packageDir, { recursive: true });
    mkdirSync(join(packageDir, 'mcp'));
    writeFileSync(join(packageDir, 'mcp/library.json'), JSON.stringify(collectLibrary({ packageFolder: packageDir, docsDirs: [NGCODE_DOCS], readShipped: false })));
    const consumer = collectLibrary({ packageFolder: packageDir });
    rmSync(packageDir, { recursive: true, force: true });
    expect(byName('CardComponent', consumer).templateSlots?.[0]?.contextType).toBe('CardFooterContext');
    expect(byName('CardComponent', consumer).fieldSources['templateSlots']).toBe('shipped');
    expect(consumer.examples.find((example) => example.id === 'components-button--primary')).toMatchObject({ source: 'shipped', scss: '.host { display: block; }' });
  });
});
