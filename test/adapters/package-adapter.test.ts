import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { packageAdapter } from '../../src/adapters/package/read-package-source.js';
import { readEntryPoints } from '../../src/adapters/package/read-entry-points.js';
import { readClassFacts } from '../../src/adapters/package/fesm/read-class-facts.js';
import { parseSource } from '../../src/shared/ast/parse-source.js';
import { ACME_PACKAGE } from '../support/fixture-paths.js';

const packageJson = JSON.parse(readFileSync(join(ACME_PACKAGE, 'package.json'), 'utf8'));
const result = packageAdapter.read({ packageDir: ACME_PACKAGE, packageJson, docsDirs: [] });
const byName = (name: string) => result.items.find((candidate) => candidate.name === name)!;

describe('package adapter', () => {
  it('reads the entry points from the exports map, primary first', () => {
    const entries = readEntryPoints(ACME_PACKAGE, packageJson);
    expect(entries.map((entry) => entry.importPath)).toEqual(['@acme/ui', '@acme/ui/testing', '@acme/ui/tooltip']);
    expect(result.library).toMatchObject({ name: '@acme/ui', version: '1.2.0', angularVersion: '^20.0.0' });
  });

  it('follows re-exports into chunk files and skips private exports', () => {
    const names = result.items.map((candidate) => candidate.name);
    expect(names).toContain('ButtonComponent');
    expect(names).toContain('AcmeButtonVariant');
    expect(names).not.toContain('ɵinternalHelper');
    expect(byName('ButtonComponent').importPath).toBe('@acme/ui');
    expect(byName('TooltipDirective').importPath).toBe('@acme/ui/tooltip');
  });

  it('reads signal inputs, aliases, required, model and outputs from the .d.ts', () => {
    const button = byName('ButtonComponent');
    expect(button).toMatchObject({ kind: 'component', selector: 'acme-button', standalone: true, exportAs: ['acmeButton'] });
    const inputs = Object.fromEntries(button.inputs!.map((input) => [input.name, input]));
    expect(inputs['label']).toMatchObject({ type: 'string', api: 'signal', defaultValue: "'Save'", description: 'The text on the button.' });
    expect(inputs['disabled']).toMatchObject({ type: 'boolean', defaultValue: 'false' });
    expect(inputs['aria-label']).toMatchObject({ property: 'ariaLabel', required: true });
    expect(inputs['aria-label']!.defaultValue).toBeUndefined();
    expect(inputs['pressed']).toMatchObject({ api: 'model', type: 'boolean' });
    expect(button.outputs).toEqual([
      expect.objectContaining({ name: 'pressedChange', fromModel: true, type: 'boolean' }),
      expect.objectContaining({ name: 'clicked', type: 'MouseEvent', description: 'Emits when the user clicks the button.' }),
    ]);
    expect(button.slots).toEqual([{ selector: '[acmeButtonIcon]' }, { selector: '*' }]);
    expect(button.methods!.map((method) => method.name)).toEqual(['focus']);
  });

  it('reads decorator inputs, defaults from constructor fields and the deprecated tag', () => {
    const card = byName('CardComponent');
    expect(card.standalone).toBe(false);
    expect(card.deprecated).toContain('PanelComponent');
    expect(card.inputs).toEqual([
      expect.objectContaining({ name: 'title', type: 'string', api: 'decorator', defaultValue: "''" }),
      expect.objectContaining({ name: 'elevation', type: 'number', defaultValue: '1' }),
    ]);
    expect(card.outputs).toEqual([expect.objectContaining({ name: 'closed', type: 'string' })]);
    expect(card.slots).toEqual([{ selector: 'acme-card-header' }, { selector: '*' }]);
  });

  it('reads directives, pipes, services, modules, functions, constants and types', () => {
    expect(byName('TooltipDirective')).toMatchObject({ kind: 'directive', selector: '[acmeTooltip]', exportAs: ['acmeTooltip'] });
    expect(byName('TooltipDirective').inputs![0]).toMatchObject({ name: 'acmeTooltip', property: 'text', required: true });
    expect(byName('TruncatePipe')).toMatchObject({ kind: 'pipe', pipeName: 'acmeTruncate', standalone: true });
    expect(byName('NotifyService').kind).toBe('service');
    expect(byName('NotifyService').methods!.map((method) => method.signature)).toEqual(['show(text: string, duration?: number): void', 'clear(): void']);
    expect(byName('CardModule')).toMatchObject({ kind: 'ngmodule', exports: ['CardComponent'] });
    expect(byName('provideAcmeUi')).toMatchObject({ kind: 'function', description: 'Adds the library providers to the app.' });
    expect(byName('provideAcmeUi').signature).toContain('function provideAcmeUi(options?: AcmeUiOptions): EnvironmentProviders;');
    expect(byName('ACME_UI_OPTIONS').signature).toBe('const ACME_UI_OPTIONS: InjectionToken<AcmeUiOptions>');
    expect(byName('AcmeUiOptions').signature).toContain('buttonVariant?: AcmeButtonVariant');
  });

  it('keeps literal defaults and turns any other default into "computed"', () => {
    const position = byName('TooltipDirective').inputs!.find((input) => input.name === 'acmeTooltipPosition')!;
    expect(position.defaultValue).toBe('computed');
    const facts = readClassFacts(parseSource('x.mjs', `class X {
      a = input([1, 'two', { three: true, four: null }]);
      b = input(-1);
      c = input(this.config?.c || 1);
      d = input(\`\${prefix}-id\`);
      e = input({ ...base });
    }`)).get('X')!;
    expect(Object.fromEntries(facts.defaults)).toEqual({ a: "[1, 'two', { three: true, four: null }]", b: '-1', c: 'computed', d: 'computed', e: 'computed' });
  });

  it('drops the ng-component placeholder selector and reads extends and abstract', () => {
    expect(byName('FieldBaseComponent')).toMatchObject({ kind: 'component', abstract: true });
    expect(byName('FieldBaseComponent').selector).toBeUndefined();
    expect(byName('ConfirmDialogComponent').selector).toBeUndefined();
    expect(byName('TextFieldComponent')).toMatchObject({ selector: 'acme-text-field', extends: 'FieldBaseComponent' });
  });

  it('turns JSDoc @example into an example and the README into a page', () => {
    expect(result.examples).toEqual([expect.objectContaining({ itemName: 'ButtonComponent', html: '<acme-button label="Save" variant="filled" />' })]);
    expect(result.pages[0]).toMatchObject({ id: 'readme', title: 'README' });
    expect(result.pages[0]!.text).toContain('--acme-primary');
  });

  it('reports what it read', () => {
    expect(result.report.found).toBe(true);
    expect(result.report.counts).toMatchObject({ entryPoints: 3, component: 6, directive: 2, pipe: 1, service: 1 });
  });
});
