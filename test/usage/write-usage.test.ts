import { describe, expect, it } from 'vitest';
import { collectLibrary } from '../../src/collect/collect-library.js';
import { parseSelector } from '../../src/usage/parse-selector.js';
import { writeUsage } from '../../src/usage/write-usage.js';
import { CONSUMER_APP } from '../support/fixture-paths.js';

const model = collectLibrary({ packageName: '@acme/ui', root: CONSUMER_APP });
const find = (name: string) => model.items.find((candidate) => candidate.name === name)!;

describe('writeUsage', () => {
  it('writes a standalone host with the required inputs, given values and slots', () => {
    const usage = writeUsage(model, find('ButtonComponent'), { label: 'Delete', disabled: true });
    expect(usage.importName).toBe('ButtonComponent');
    expect(usage.code).toContain("import { ButtonComponent } from '@acme/ui';");
    expect(usage.code).toContain('imports: [ButtonComponent]');
    expect(usage.html).toBe('<acme-button label="Delete" [disabled]="true" aria-label="text" (clicked)="onClicked($event)">\n  <div acmeButtonIcon>…</div>\n  Content\n</acme-button>');
    expect(usage.code).toContain('onClicked(event: MouseEvent): void {}');
    expect(usage.notes.join(' ')).toContain('Optional inputs: variant, pressed.');
  });

  it('imports the NgModule for a non-standalone component', () => {
    const usage = writeUsage(model, find('CardComponent'), { title: 'Orders' });
    expect(usage.importName).toBe('CardModule');
    expect(usage.code).toContain('imports: [CardModule]');
    expect(usage.html).toContain('<acme-card title="Orders" (closed)="onClosed($event)">');
  });

  it('binds a directive input on its selector attribute', () => {
    const usage = writeUsage(model, find('TooltipDirective'), { acmeTooltip: 'Copy the link' });
    expect(usage.importPath).toBe('@acme/ui/tooltip');
    expect(usage.html).toBe('<div acmeTooltip="Copy the link"></div>');
  });

  it('writes pipes, services and provider functions', () => {
    expect(writeUsage(model, find('TruncatePipe')).html).toBe('{{ value | acmeTruncate }}');
    expect(writeUsage(model, find('NotifyService')).code).toContain('private readonly notifyService = inject(NotifyService);');
    expect(writeUsage(model, find('provideAcmeUi')).code).toContain('providers: [provideAcmeUi()]');
  });

  it('writes a model input as a two-way binding with a field', () => {
    const usage = writeUsage(model, find('ButtonComponent'), { pressed: true });
    expect(usage.html).toContain('[(pressed)]="pressed"');
    expect(usage.code).toContain('pressed = true;');
  });
});

describe('writeUsage for a component without a selector', () => {
  it('never writes an ng-component template', () => {
    for (const name of ['FieldBaseComponent', 'ConfirmDialogComponent', 'HostLogicComponent']) {
      const usage = writeUsage(model, find(name));
      expect(usage.html).toBeUndefined();
      expect(usage.code).not.toContain('ng-component');
      expect(usage.notes[0]).toBe(`${name} has no selector, so it cannot be used in a template.`);
    }
  });

  it('says to extend a base class and names its subclasses', () => {
    const usage = writeUsage(model, find('FieldBaseComponent'));
    expect(usage.code).toContain("@Component({ selector: 'app-my-field-base', template: '…' })");
    expect(usage.code).toContain('export class MyFieldBaseComponent extends FieldBaseComponent {}');
    expect(usage.notes[1]).toBe('It is a base class: extend it. Library classes that extend it: TextFieldComponent.');
  });

  it('says to open a dialog with a dialog service', () => {
    const usage = writeUsage(model, find('ConfirmDialogComponent'));
    expect(usage.code).toContain('this.dialog.open(ConfirmDialogComponent)');
  });

  it('says only that there is no template usage when the model cannot tell', () => {
    const usage = writeUsage(model, find('HostLogicComponent'));
    expect(usage.code).toBe("import { HostLogicComponent } from '@acme/ui';");
    expect(usage.notes[1]).toContain('There is no template usage.');
  });
});

describe('parseSelector', () => {
  it('reads element, attributes and classes of the first selector', () => {
    expect(parseSelector('button[acme-button]:not([disabled]), a[acme-button]')).toEqual({ element: 'button', attributes: [{ name: 'acme-button', value: undefined }], classes: [] });
    expect(parseSelector('[role=tab].acme-tab')).toEqual({ attributes: [{ name: 'role', value: 'tab' }], classes: ['acme-tab'] });
  });
});
