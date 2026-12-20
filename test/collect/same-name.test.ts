import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { collectLibrary } from '../../src/collect/collect-library.js';
import { isExampleOf, readItemId } from '../../src/model/item-id.js';
import type { LibraryModel } from '../../src/model/library-model.js';
import { LibraryStore } from '../../src/server/library-store.js';

function writeEntryPoint(folder: string, name: string, input: string): void {
  mkdirSync(join(folder, name));
  writeFileSync(join(folder, name, 'index.d.ts'), `import * as i0 from '@angular/core';
/**
 * Card of ${name}.
 * @example <${name}-card />
 */
export declare class CardComponent {
  ${input}: string;
  static ɵcmp: i0.ɵɵComponentDeclaration<CardComponent, "${name}-card", never, { "${input}": { "alias": "${input}"; "required": false; }; }, {}, never, never, true, never>;
}`);
  writeFileSync(join(folder, name, 'index.mjs'), `class CardComponent { ${input} = 'from-${name}'; } export { CardComponent };`);
}

describe('the same class name in two entry points', () => {
  let folder = '';
  let model: LibraryModel;

  beforeAll(() => {
    folder = mkdtempSync(join(tmpdir(), 'mcpify-same-'));
    const exportsMap = Object.fromEntries(['a', 'b'].map((name) => [`./${name}`, { types: `./${name}/index.d.ts`, default: `./${name}/index.mjs` }]));
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: '@acme/same', version: '1.0.0', exports: exportsMap }));
    writeEntryPoint(folder, 'a', 'title');
    writeEntryPoint(folder, 'b', 'title');
    model = collectLibrary({ packageFolder: folder });
  });
  afterAll(() => rmSync(folder, { recursive: true, force: true }));

  it('keeps both, each with its own description, default and example', () => {
    expect(model.items.map((apiItem) => [apiItem.importPath, apiItem.description, apiItem.inputs[0]!.defaultValue])).toEqual([
      ['@acme/same/a', 'Card of a.', "'from-a'"],
      ['@acme/same/b', 'Card of b.', "'from-b'"],
    ]);
    const examplesOf = (index: number) => model.examples.filter((example) => isExampleOf(example, model.items[index]!)).map((example) => example.html);
    expect([examplesOf(0), examplesOf(1)]).toEqual([['<a-card />'], ['<b-card />']]);
  });

  it('finds each one by import path and name', () => {
    const store = new LibraryStore([() => model]);
    for (const apiItem of model.items) expect(store.findItem(readItemId(model, apiItem))?.apiItem).toBe(apiItem);
    expect(readItemId(model, model.items[1]!)).toBe('@acme/same/b#CardComponent');
    expect(store.findItem('CardComponent')?.apiItem).toBe(model.items[0]);
  });
});
