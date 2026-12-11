/**
 * The usage of a component or directive without a selector. It cannot go in
 * a template. The model tells how it is used when it can:
 *
 * - an abstract class, or a class that other library classes extend: extend it;
 * - a name that says dialog (Dialog, Modal, Sheet, Drawer): open it with a dialog service;
 * - a name that says page (Page, Route, View): use it as a route component.
 *
 * Otherwise the usage says only that there is no template usage.
 */
import type { ApiItem, LibraryModel } from '../model/library-model.js';
import type { WrittenUsage } from './write-usage.js';

const DIALOG_NAME = /(Dialog|Modal|Sheet|Drawer)(Component)?$/;
const PAGE_NAME = /(Page|Route|View)(Component)?$/;

/** Writes the usage of an item without a selector. */
export function writeSelectorlessUsage(model: LibraryModel, apiItem: ApiItem, importPath: string): WrittenUsage {
  const importLine = `import { ${apiItem.name} } from '${importPath}';`;
  const subclasses = model.items.filter((candidate) => candidate.extends === apiItem.name).map((candidate) => candidate.name);
  const notes = [`${apiItem.name} has no selector, so it cannot be used in a template.`];
  let code: string;
  if (apiItem.abstract || subclasses.length > 0) {
    notes.push(`It is a base class: extend it.${subclasses.length > 0 ? ` Library classes that extend it: ${subclasses.slice(0, 10).join(', ')}.` : ''}`);
    const decorator = apiItem.kind === 'directive' ? 'Directive' : 'Component';
    const template = decorator === 'Component' ? ", template: '…'" : '';
    code = [`import { ${decorator} } from '@angular/core';`, importLine, '', `@${decorator}({ selector: 'app-my-${toKebab(apiItem.name)}'${template} })`, `export class My${apiItem.name} extends ${apiItem.name} {}`].join('\n');
  } else if (DIALOG_NAME.test(apiItem.name)) {
    const dialogServices = model.items.filter((candidate) => candidate.kind === 'service' && /Dialog|Modal|Overlay/.test(candidate.name)).map((candidate) => candidate.name);
    notes.push(`Its name says it is a dialog: open it with a dialog service${dialogServices.length > 0 ? ` (this library has ${dialogServices.join(', ')}; see get_component)` : ''}.`);
    code = [importLine, '', `// For example: this.dialog.open(${apiItem.name});`].join('\n');
  } else if (PAGE_NAME.test(apiItem.name)) {
    notes.push('Its name says it is a page: use it as a route component.');
    code = [`import { Routes } from '@angular/router';`, importLine, '', `export const routes: Routes = [{ path: '…', component: ${apiItem.name} }];`].join('\n');
  } else {
    notes.push('There is no template usage. Check the docs (get_docs) for how the library uses it.');
    code = importLine;
  }
  return { importName: apiItem.name, importPath, code, notes };
}

function toKebab(name: string): string {
  return name.replace(/(Component|Directive)$/, '').replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}
