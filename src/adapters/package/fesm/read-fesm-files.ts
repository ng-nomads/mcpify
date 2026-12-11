/**
 * Reads the FESM files (`.mjs`) of a package and adds what the `.d.ts`
 * files do not have: input defaults and the content slots of the template.
 */
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { EntryPoint } from '../../../model/library-model.js';
import type { PartialItem } from '../../../model/source-result.js';
import { parseSource } from '../../../shared/ast/parse-source.js';
import { isPlainRecord } from '../../../shared/ast/evaluate-literal.js';
import { readTextFile } from '../../../shared/files/read-text-file.js';
import { readClassFacts, type ClassFacts } from './read-class-facts.js';
import { readTemplateSlots } from './read-template-slots.js';

const MAX_MODULE_FILES = 400;

/** Reads the class facts of every `.mjs` file in the folders of the entry points. */
export function readFesmFacts(entryPoints: EntryPoint[]): { facts: Map<string, ClassFacts>; fileCount: number } {
  const facts = new Map<string, ClassFacts>();
  const files = listModuleFiles(entryPoints);
  for (const file of files) {
    const text = readTextFile(file);
    if (!text || !text.includes('class ')) continue;
    for (const [name, classFacts] of readClassFacts(parseSource(file, text))) {
      if (!facts.has(name)) facts.set(name, classFacts);
    }
  }
  return { facts, fileCount: files.length };
}

/** Adds the FESM facts to an item from the `.d.ts` files. */
export function applyFesmFacts(item: PartialItem, facts: ClassFacts | undefined): void {
  if (!facts) return;
  for (const input of item.inputs ?? []) {
    const value = facts.defaults.get(input.property ?? input.name);
    if (value !== undefined && input.defaultValue === undefined && !input.required) input.defaultValue = value;
  }
  const declaration = facts.declaration;
  if (!declaration) return;
  if (!item.selector && typeof declaration['selector'] === 'string') item.selector = declaration['selector'];
  if (!item.pipeName && typeof declaration['name'] === 'string') item.pipeName = declaration['name'];
  if (item.standalone === undefined && typeof declaration['isStandalone'] === 'boolean') {
    item.standalone = declaration['isStandalone'];
  }
  const template = declaration['template'];
  if (typeof template === 'string') {
    const selectors = readTemplateSlots(template);
    if (selectors.length > 0) item.slots = selectors.map((selector) => ({ selector }));
  }
  if (!item.inputs?.length && isPlainRecord(declaration['inputs'])) item.inputs = readDeclaredInputs(declaration['inputs'], facts);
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
