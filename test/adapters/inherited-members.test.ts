import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { packageAdapter } from '../../src/adapters/package/read-package-source.js';
import type { PartialItem } from '../../src/model/source-result.js';

const packageJson = { name: '@acme/inherit', version: '1.0.0', exports: { '.': { types: './index.d.ts', default: './fesm/index.mjs' } } };

/** `BaseButton` and `Root` are not exported. `Root` is in another file. */
const TYPES = `
import * as i0 from '@angular/core';
import { Tooltip } from '@other/lib';
import { Root } from './root';
declare class BaseButton$1 extends Root {
  /** The text. */
  name: string;
  color: string;
  changed: i0.OutputEmitterRef<string>;
  open(): void;
  reset(hard: boolean): void;
  protected hidden(): void;
  static ngAcceptInputType_disabled: string;
  static ɵdir: i0.ɵɵDirectiveDeclaration<BaseButton$1, never, never, { "name": { "alias": "name"; "required": true; }; "color": { "alias": "color"; "required": false; }; }, { "changed": "changed"; }, never, never, true, never>;
}
declare class FlatButton extends BaseButton$1 {
  color: 'red' | 'blue';
  open(): void;
  open(now: boolean): void;
  static ɵcmp: i0.ɵɵComponentDeclaration<FlatButton, "flat-button", never, { "color": { "alias": "tone"; "required": false; }; }, {}, never, never, true, never>;
}
declare class MyTooltip extends Tooltip {
  static ɵdir: i0.ɵɵDirectiveDeclaration<MyTooltip, "[myTooltip]", never, {}, {}, never, never, true, never>;
}
export { FlatButton, MyTooltip };
`;
const ROOT = `
import * as core from '@angular/core';
export declare class Root {
  disabled: core.InputSignal<boolean>;
  static ɵdir: core.ɵɵDirectiveDeclaration<Root, never, never, { "disabled": { "alias": "disabled"; "required": false; "isSignal": true; }; }, {}, never, never, true, never>;
}
`;
const MODULE = `
class Root { disabled = input(false); }
class BaseButton { color = 'grey'; }
class FlatButton extends BaseButton { color = 'red'; }
export { FlatButton };
`;

describe('inherited members', () => {
  let folder = '';
  let items: PartialItem[] = [];
  const byName = (name: string) => items.find((candidate) => candidate.name === name)!;

  beforeAll(() => {
    folder = mkdtempSync(join(tmpdir(), 'mcpify-inherit-'));
    mkdirSync(join(folder, 'fesm'));
    writeFileSync(join(folder, 'package.json'), JSON.stringify(packageJson));
    writeFileSync(join(folder, 'index.d.ts'), TYPES);
    writeFileSync(join(folder, 'root.d.ts'), ROOT);
    writeFileSync(join(folder, 'fesm/index.mjs'), MODULE);
    items = packageAdapter.read({ packageDir: folder, packageJson, docsDirs: [] }).items;
  });
  afterAll(() => rmSync(folder, { recursive: true, force: true }));

  it('adds the inputs of all base classes, and the nearest class wins', () => {
    const inputs = byName('FlatButton').inputs!;
    expect(inputs.map((input) => input.name)).toEqual(['tone', 'name', 'disabled']);
    expect(inputs[0]).toMatchObject({ property: 'color', type: "'red' | 'blue'", defaultValue: "'red'" });
    expect(inputs[1]).toMatchObject({ required: true, description: 'The text.' });
    expect(inputs[2]).toMatchObject({ api: 'signal', defaultValue: 'false' });
  });

  it('adds the outputs and the public methods, with the overloads of one class', () => {
    expect(byName('FlatButton').outputs).toEqual([expect.objectContaining({ name: 'changed', type: 'string' })]);
    expect(byName('FlatButton').methods!.map((method) => method.signature)).toEqual(['open(): void', 'open(now: boolean): void', 'reset(hard: boolean): void']);
  });

  it('keeps the name of a base class of another package', () => {
    expect(byName('MyTooltip')).toMatchObject({ extends: 'Tooltip', inputs: [] });
    expect(items.map((candidate) => candidate.name)).toEqual(['FlatButton', 'MyTooltip']);
  });
});
