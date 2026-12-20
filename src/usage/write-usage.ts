/**
 * Writes a minimal, correct usage of one item: the import, a standalone host
 * component with the `imports` array and a template made from the model.
 */
import type { ApiItem, LibraryModel } from '../model/library-model.js';
import { readTypeAliases, writeTemplate } from './write-template.js';
import { writeSelectorlessUsage } from './write-selectorless-usage.js';

/** The usage of one item. */
export interface WrittenUsage {
  /** The class to put in `imports` (the item, or the NgModule that exports it). */
  importName: string;
  importPath: string;
  html?: string;
  code: string;
  notes: string[];
}

/** Writes the usage. `values` are input values by public name. */
export function writeUsage(model: LibraryModel, apiItem: ApiItem, values: Record<string, unknown> = {}): WrittenUsage {
  const importPath = apiItem.importPath ?? model.name;
  const notes: string[] = [];
  const declarable = apiItem.kind === 'component' || apiItem.kind === 'directive' || apiItem.kind === 'pipe';
  if (!declarable) return writeOtherUsage(apiItem, importPath);
  if (apiItem.kind !== 'pipe' && !apiItem.selector) return writeSelectorlessUsage(model, apiItem, importPath);
  const owner = findOwnerModule(model, apiItem);
  const importName = owner?.name ?? apiItem.name;
  const ownerPath = owner?.importPath ?? importPath;
  if (owner) notes.push(`${apiItem.name} is not standalone. Import ${owner.name}, which exports it.`);
  const template = writeTemplate(apiItem, { values, outputCount: 2, typeAliases: readTypeAliases(model.items) });
  const optional = apiItem.inputs.filter((input) => !input.required && values[input.name] === undefined).map((input) => input.name);
  if (optional.length > 0) notes.push(`Optional inputs: ${optional.slice(0, 15).join(', ')}${optional.length > 15 ? ', …' : ''}.`);
  const members = [
    ...(template?.fields ?? []).map((field) => `  ${field.name}${field.type && field.initializer === 'undefined!' ? `: ${field.type}` : ''} = ${field.initializer};`),
    ...(template?.handlers ?? []).map((handler) => `  ${handler.name}(event: ${handler.type ?? 'unknown'}): void {}`),
  ];
  const code = [
    `import { Component } from '@angular/core';`,
    `import { ${importName} } from '${ownerPath}';`,
    '',
    '@Component({',
    `  selector: 'app-example',`,
    `  imports: [${importName}],`,
    `  template: \``,
    indent(template?.html ?? '', '    '),
    '  `,',
    '})',
    `export class ExampleComponent {${members.length > 0 ? `\n${members.join('\n')}\n` : ''}}`,
  ].join('\n');
  return { importName, importPath: ownerPath, html: template?.html, code, notes };
}

/** Finds the NgModule that exports a non-standalone item. */
export function findOwnerModule(model: LibraryModel, apiItem: ApiItem): ApiItem | undefined {
  if (apiItem.standalone === true) return undefined;
  const owners = model.items.filter((candidate) => candidate.kind === 'ngmodule' && candidate.exports?.includes(apiItem.name));
  return owners.find((owner) => owner.importPath === apiItem.importPath) ?? owners[0];
}

function writeOtherUsage(apiItem: ApiItem, importPath: string): WrittenUsage {
  const importLine = `import { ${apiItem.name} } from '${importPath}';`;
  const lines = [importLine, ''];
  if (apiItem.kind === 'service') {
    lines.unshift(`import { inject } from '@angular/core';`);
    lines.push(`private readonly ${lowerFirst(apiItem.name)} = inject(${apiItem.name});`);
  } else if (apiItem.kind === 'function' && /^provide[A-Z]/.test(apiItem.name)) {
    lines.push(`bootstrapApplication(AppComponent, {`, `  providers: [${apiItem.name}()],`, `});`);
  } else if (apiItem.kind === 'ngmodule') {
    lines.push(`@Component({ imports: [${apiItem.name}] })`);
  } else if (apiItem.signature) {
    lines.push(`// ${apiItem.signature.split('\n')[0]}`);
  }
  return { importName: apiItem.name, importPath, code: lines.join('\n'), notes: [] };
}

function lowerFirst(name: string): string {
  return `${name.charAt(0).toLowerCase()}${name.slice(1)}`;
}

function indent(text: string, prefix: string): string {
  return text.split('\n').map((line) => (line ? `${prefix}${line}` : line)).join('\n');
}
