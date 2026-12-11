import { describe, expect, it } from 'vitest';
import { collectLibrary } from '../../src/collect/collect-library.js';
import { isPackageName, locateInstalledPackage } from '../../src/collect/locate-package.js';
import { matchNameHint } from '../../src/collect/merge/match-name-hint.js';
import { mergeResults } from '../../src/collect/merge/merge-results.js';
import { createEmptyResult } from '../../src/model/source-result.js';
import { COMPODOC_DOCS, CONSUMER_APP, NEO_DOCS_SITE, STORYBOOK_DOCS } from '../support/fixture-paths.js';

const model = collectLibrary({ packageName: '@acme/ui', root: CONSUMER_APP, docsDirs: [STORYBOOK_DOCS, COMPODOC_DOCS, NEO_DOCS_SITE] });
const byName = (name: string) => model.items.find((candidate) => candidate.name === name)!;

describe('collectLibrary', () => {
  it('finds the package from a folder below the app', () => {
    expect(locateInstalledPackage('@acme/ui', `${CONSUMER_APP}/src/app`).packageJson.version).toBe('1.2.0');
    expect(() => locateInstalledPackage('@acme/missing', CONSUMER_APP)).toThrow(/not installed/);
    expect(isPackageName('../etc')).toBe(false);
  });

  it('keeps the package shape and takes text from the best source per field', () => {
    const button = byName('ButtonComponent');
    expect(button.sources).toEqual(['package', 'compodoc', 'storybook']);
    expect(button.fieldSources).toMatchObject({ selector: 'package', description: 'package' });
    const ariaLabel = button.inputs.find((input) => input.name === 'aria-label')!;
    expect(ariaLabel).toMatchObject({ required: true, sources: ['package', 'compodoc', 'storybook'] });
    expect(ariaLabel.defaultValue).toBeUndefined();
    const card = byName('CardComponent');
    expect(card.fieldSources['description']).toBe('neo-docs');
    expect(card.inputs[1]).toMatchObject({ name: 'elevation', type: 'number', defaultValue: '1', description: 'The shadow depth.' });
    expect(card.slots[0]).toEqual({ selector: 'acme-card-header', description: 'The header row, above the title.' });
  });

  it('drops docs-only items and members that are not in the public API', () => {
    expect(model.items.some((candidate) => candidate.name === 'InternalRippleComponent')).toBe(false);
    expect(byName('ButtonComponent').inputs.some((input) => input.name === 'internalOnly')).toBe(false);
    const compodoc = model.sources.find((report) => report.source === 'compodoc')!;
    expect(compodoc.notes.join(' ')).toContain('InternalRippleComponent');
  });

  it('resolves story title hints and makes HTML from story args', () => {
    const tooltip = model.examples.find((example) => example.id === 'directives-tooltip--default')!;
    expect(tooltip.itemName).toBe('TooltipDirective');
    const primary = model.examples.find((example) => example.id === 'components-button--primary')!;
    expect(primary.html).toBe('<acme-button label="Save" variant="filled" aria-label="Save the form"></acme-button>');
    expect(model.examples.find((example) => example.id === 'components-card--basic')!.itemName).toBe('CardComponent');
  });

  it('orders examples neo-docs first and pages without duplicates', () => {
    expect(model.examples[0]!.source).toBe('neo-docs');
    const ids = model.pages.map((page) => page.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(expect.arrayContaining(['readme', 'guide-getting-started', 'mdx-button', 'mdx-introduction']));
  });

  it('keeps docs-only items when no package is known', () => {
    const docsOnly = collectLibrary({ docsDirs: [COMPODOC_DOCS] });
    expect(docsOnly.items.map((candidate) => candidate.name)).toContain('InternalRippleComponent');
  });

  it('turns an adapter error into a note', () => {
    const merged = mergeResults([createEmptyResult('package', ['The package adapter failed: boom'])], '@acme/ui');
    expect(merged.name).toBe('@acme/ui');
    expect(merged.sources[0]!.notes).toEqual(['The package adapter failed: boom']);
  });
});

describe('matchNameHint', () => {
  const targets = [
    { name: 'ButtonGroupComponent', kind: 'component', selector: 'acme-button-group' },
    { name: 'TooltipDirective', kind: 'directive', selector: '[acmeTooltip]' },
  ];
  it('matches titles by class name, selector and selector without prefix', () => {
    expect(matchNameHint('Components/Button Group', targets)).toBe('ButtonGroupComponent');
    expect(matchNameHint('acme-button-group', targets)).toBe('ButtonGroupComponent');
    expect(matchNameHint('Directives/Tooltip', targets)).toBe('TooltipDirective');
    expect(matchNameHint('Introduction', targets)).toBeUndefined();
  });
});
