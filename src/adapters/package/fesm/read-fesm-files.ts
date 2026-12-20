/**
 * Reads the FESM files (`.mjs`) of a package and adds what the `.d.ts`
 * files do not have: input defaults and the content slots of the template.
 */
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { PLACEHOLDER_SELECTOR, type EntryPoint } from '../../../model/library-model.js';
import type { PartialItem } from '../../../model/source-result.js';
import { parseSource } from '../../../shared/ast/parse-source.js';
import { isPlainRecord } from '../../../shared/ast/evaluate-literal.js';
import { readTextFile } from '../../../shared/files/read-text-file.js';
import { readClassFacts, type ClassFacts } from './read-class-facts.js';

const MAX_MODULE_FILES = 400;

/** The facts of all classes. `find` looks first in the file of the entry point: two files can have a class with the same name. */
export interface FesmFacts {
  fileCount: number;
  find(className: string, importPath?: string): ClassFacts | undefined;
}

/** Reads the class facts of every `.mjs` file in the folders of the entry points. */
export function readFesmFacts(entryPoints: EntryPoint[]): FesmFacts {
  const facts = new Map<string, ClassFacts>();
  const factsByFile = new Map<string, Map<string, ClassFacts>>();
  const files = listModuleFiles(entryPoints);
  for (const file of files) {
    const text = readTextFile(file);
    if (!text || !text.includes('class ')) continue;
    const fileFacts = readClassFacts(parseSource(file, text));
    factsByFile.set(file, fileFacts);
    for (const [name, classFacts] of fileFacts) {
      if (!facts.has(name)) facts.set(name, classFacts);
    }
  }
  const fileByImportPath = new Map(entryPoints.map((entry) => [entry.importPath, entry.moduleFile]));
  return {
    fileCount: files.length,
    find: (name, importPath) => factsByFile.get(fileByImportPath.get(importPath ?? '') ?? '')?.get(name) ?? facts.get(name),
  };
}

/** Adds the input defaults of a class, or of one of its base classes. A known default stays. */
export function applyDefaults(partialItem: PartialItem, facts: ClassFacts | undefined): void {
  for (const input of partialItem.inputs ?? []) {
    const value = facts?.defaults.get(input.property ?? input.name);
    if (value !== undefined && input.defaultValue === undefined && !input.required) input.defaultValue = value;
  }
}

/** Adds the FESM facts to an item from the `.d.ts` files. */
export function applyFesmFacts(partialItem: PartialItem, facts: ClassFacts | undefined): void {
  if (!facts) return;
  applyDefaults(partialItem, facts);
  const declaration = facts.declaration;
  if (!declaration) return;
  const selector = declaration['selector'];
  if (!partialItem.selector && typeof selector === 'string' && selector !== PLACEHOLDER_SELECTOR) partialItem.selector = selector;
  if (!partialItem.pipeName && typeof declaration['name'] === 'string') partialItem.pipeName = declaration['name'];
  if (partialItem.standalone === undefined && typeof declaration['isStandalone'] === 'boolean') {
    partialItem.standalone = declaration['isStandalone'];
  }
  const template = declaration['template'];
  if (typeof template === 'string') {
    const selectors = readTemplateSlots(template);
    if (selectors.length > 0) partialItem.slots = selectors.map((selector) => ({ selector }));
  }
  if (!partialItem.inputs?.length && isPlainRecord(declaration['inputs'])) partialItem.inputs = readDeclaredInputs(declaration['inputs'], facts);
}

/** Reads inputs from a partial declaration, for a class without `.d.ts` metadata. */
function readDeclaredInputs(inputs: Record<string, unknown>, facts: ClassFacts): NonNullable<PartialItem['inputs']> {
  return Object.entries(inputs).map(([property, value]) => {
    let name = property;
    let required = false;
    let isSignal = false;
    if (typeof value === 'string') name = value;
    if (Array.isArray(value) && typeof value[0] === 'string') name = value[0];
    if (isPlainRecord(value)) {
      name = typeof value['publicName'] === 'string' ? value['publicName'] : property;
      required = value['isRequired'] === true;
      isSignal = value['isSignal'] === true;
    }
    return { name, property, required: required || undefined, api: isSignal ? 'signal' : 'decorator', defaultValue: facts.defaults.get(property) };
  });
}

function listModuleFiles(entryPoints: EntryPoint[]): string[] {
  const folders = new Set(entryPoints.flatMap((entry) => (entry.moduleFile ? [dirname(entry.moduleFile)] : [])));
  const files: string[] = [];
  for (const folder of folders) {
    let names: string[] = [];
    try {
      names = readdirSync(folder).filter((name) => name.endsWith('.mjs') || name.endsWith('.js')).sort();
    } catch {
      continue;
    }
    for (const name of names) {
      if (files.length >= MAX_MODULE_FILES) break;
      files.push(join(folder, name));
    }
  }
  return files;
}

/** Returns the `select` value of each `<ng-content>` in the template. `*` is the default slot. */
export function readTemplateSlots(template: string): string[] {
  const selectors: string[] = [];
  for (const match of template.matchAll(/<ng-content\b([^>]*)>/gi)) {
    const attributes = match[1] ?? '';
    const select = /\bselect\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attributes);
    const selector = (select?.[1] ?? select?.[2] ?? '*').trim() || '*';
    if (!selectors.includes(selector)) selectors.push(selector);
  }
  return selectors;
}
