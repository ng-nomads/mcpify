/**
 * Joins the results of all adapters into one `LibraryModel`: library fields,
 * items (see merge-items.ts), examples and pages, and the source reports.
 */
import { SCHEMA_VERSION, type Example, type LibraryModel, type SourceName } from '../../model/library-model.js';
import type { PartialExample, PartialPage, SourceResult } from '../../model/source-result.js';
import { readTypeAliases, writeTemplate } from '../../usage/write-template.js';
import { SHAPE_ORDER, pickField } from './field-priority.js';
import { matchNameHint } from './match-name-hint.js';
import { mergeItems } from './merge-items.js';

const EXAMPLE_ORDER: SourceName[] = ['neo-docs', 'shipped', 'ngcode', 'storybook', 'compodoc', 'package'];

/** Merges the adapter results. `fallbackName` is used when no source names the library. */
export function mergeResults(results: SourceResult[], fallbackName: string): LibraryModel {
  const { items, dropped } = mergeItems(results);
  const libraryField = <K extends 'name' | 'version' | 'description' | 'angularVersion'>(field: K) =>
    pickField(results.map((result) => ({ source: result.source, value: result.library[field] })), SHAPE_ORDER)?.value;
  const entryPoints = pickField(results.map((result) => ({ source: result.source, value: result.library.entryPoints })), SHAPE_ORDER)?.value ?? [];
  const model: LibraryModel = {
    schemaVersion: SCHEMA_VERSION,
    generator: 'mcpify',
    name: libraryField('name') ?? fallbackName,
    version: libraryField('version'),
    description: libraryField('description'),
    angularVersion: libraryField('angularVersion'),
    entryPoints,
    items,
    examples: [],
    pages: [],
    sources: results.map((result) => ({ ...result.report, notes: [...result.report.notes] })),
  };
  for (const report of model.sources) {
    const names = dropped.get(report.source) ?? [];
    if (names.length > 0) report.notes.push(`${names.length} item(s) not in the public API were skipped: ${names.slice(0, 10).join(', ')}${names.length > 10 ? ', …' : ''}.`);
  }
  model.examples = mergeExamples(results.flatMap((result) => result.examples), model);
  model.pages = mergePages(results.flatMap((result) => result.pages), model);
  return model;
}

function mergeExamples(examples: PartialExample[], model: LibraryModel): Example[] {
  const typeAliases = readTypeAliases(model.items);
  const sorted = dropReplacedStories(examples).sort((a, b) => EXAMPLE_ORDER.indexOf(a.source) - EXAMPLE_ORDER.indexOf(b.source));
  const seen = new Set<string>();
  const merged: Example[] = [];
  for (const { itemHint, ...example } of sorted) {
    const itemName = resolveItemName(example.itemName, itemHint, model);
    const withHtml = addHtmlFromArgs({ ...example, itemName }, model, typeAliases);
    const key = `${withHtml.importPath ?? ''}|${itemName ?? ''}|${withHtml.html ?? ''}|${withHtml.ts ?? ''}|${withHtml.html || withHtml.ts ? '' : withHtml.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(removeUndefined(withHtml));
  }
  return merged;
}

/** An ngcode state has the code of the story, so it replaces the Storybook story with the same id. */
function dropReplacedStories(examples: PartialExample[]): PartialExample[] {
  const stateIds = new Set(examples.filter((example) => example.source === 'ngcode').map((example) => example.id));
  return examples.filter((example) => example.source !== 'storybook' || !stateIds.has(example.id));
}

function mergePages(pages: PartialPage[], model: LibraryModel): LibraryModel['pages'] {
  const seenText = new Set<string>();
  const seenIds = new Set<string>();
  const merged: LibraryModel['pages'] = [];
  for (const { itemHint, ...page } of pages) {
    if (seenText.has(page.text)) continue;
    seenText.add(page.text);
    let id = page.id;
    for (let index = 2; seenIds.has(id); index += 1) id = `${page.id}-${index}`;
    seenIds.add(id);
    merged.push(removeUndefined({ ...page, id, itemName: resolveItemName(page.itemName, itemHint, model) }));
  }
  return merged;
}

function resolveItemName(itemName: string | undefined, hint: string | undefined, model: LibraryModel): string | undefined {
  if (itemName && model.items.some((candidate) => candidate.name === itemName)) return itemName;
  const lookup = hint ?? itemName;
  return lookup ? matchNameHint(lookup, model.items) : undefined;
}

/** A story without a template gets one from its args and the item selector. */
function addHtmlFromArgs(example: Example, model: LibraryModel, typeAliases: Map<string, string>): Example {
  if (example.html || example.ts || !example.args || !example.itemName) return example;
  const apiItem = model.items.find((candidate) => candidate.name === example.itemName);
  const inputNames = new Set(apiItem?.inputs.map((input) => input.name));
  const values = Object.fromEntries(Object.entries(example.args).filter(([name, value]) => inputNames.has(name) && isPlainValue(value)));
  const template = apiItem ? writeTemplate(apiItem, { values, includeSlots: false, typeAliases }) : undefined;
  if (!template) return example;
  const note = 'Template made by mcpify from the story args.';
  return { ...example, html: template.html, description: example.description ? `${example.description}\n\n${note}` : note };
}

function isPlainValue(value: unknown): boolean {
  return value === null || ['string', 'number', 'boolean'].includes(typeof value) || Array.isArray(value);
}

function removeUndefined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, field]) => field !== undefined)) as T;
}
