/**
 * Merges the items of all sources into one list. Items match by name, then
 * by selector, then by a name hint. With a known public API, a docs-only
 * item is dropped and counted.
 */
import type { ApiItem, ContentSlot, ItemKind, SourceName } from '../../model/library-model.js';
import type { PartialItem, SourceResult } from '../../model/source-result.js';
import { API_SOURCES, SHAPE_ORDER, TEXT_ORDER, pickField, sortSources } from './field-priority.js';
import { matchNameHint, type HintTarget } from './match-name-hint.js';
import { mergeInputs, mergeOutputs } from './merge-members.js';

/** The merged items and the names that each source had but the public API did not. */
export interface MergedItems {
  items: ApiItem[];
  dropped: Map<SourceName, string[]>;
}

type SourcedItem = { source: SourceName; part: PartialItem };

const ITEM_FIELD_ORDER = {
  kind: SHAPE_ORDER,
  importPath: SHAPE_ORDER,
  selector: SHAPE_ORDER,
  pipeName: SHAPE_ORDER,
  exportAs: SHAPE_ORDER,
  standalone: SHAPE_ORDER,
  exports: SHAPE_ORDER,
  signature: SHAPE_ORDER,
  methods: SHAPE_ORDER,
  extends: SHAPE_ORDER,
  abstract: SHAPE_ORDER,
  description: TEXT_ORDER,
  deprecated: TEXT_ORDER,
  templateSlots: SHAPE_ORDER,
  signals: SHAPE_ORDER,
} as const;

/** The list order of kinds. */
export const KIND_ORDER: ItemKind[] = ['component', 'directive', 'pipe', 'service', 'ngmodule', 'class', 'function', 'constant', 'type'];

/** Merges the items of all results. */
export function mergeItems(results: SourceResult[]): MergedItems {
  const groups = new Map<string, SourcedItem[]>();
  const dropped = new Map<SourceName, string[]>();
  const apiResults = results.filter((result) => API_SOURCES.has(result.source) && result.items.length > 0);
  for (const result of apiResults) {
    for (const part of result.items) addToGroup(groups, findApiKey(part, result.source, groups), { source: result.source, part });
  }
  const hasApi = groups.size > 0;
  const targets: HintTarget[] = [...groups.values()].map((group) => ({ name: group[0]!.part.name, kind: group[0]!.part.kind, selector: group[0]!.part.selector }));
  for (const result of results) {
    if (apiResults.includes(result)) continue;
    for (const part of result.items) {
      const name = findGroupName(part, groups, targets);
      if (name) addToGroup(groups, name, { source: result.source, part });
      else if (!hasApi) addToGroup(groups, part.name, { source: result.source, part });
      else dropped.set(result.source, [...(dropped.get(result.source) ?? []), part.name]);
    }
  }
  const items = [...groups.values()].map((group) => buildItem(group[0]!.part.name, group));
  items.sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.name.localeCompare(b.name));
  return { items, dropped };
}

/**
 * The key is the name. When another entry point of the same source has an item with that name,
 * the key has the import path too, so both items stay.
 */
function findApiKey(part: PartialItem, source: SourceName, groups: Map<string, SourcedItem[]>): string {
  const fullKey = `${part.importPath ?? ''}#${part.name}`;
  if (groups.has(fullKey)) return fullKey;
  const sameName = groups.get(part.name);
  if (!sameName || sameName[0]!.part.importPath === part.importPath) return part.name;
  return sameName.some((entry) => entry.source === source) ? fullKey : part.name;
}

function findGroupName(part: PartialItem, groups: Map<string, SourcedItem[]>, targets: HintTarget[]): string | undefined {
  if (groups.has(part.name)) return part.name;
  if (part.selector) {
    const bySelector = targets.find((target) => target.selector && target.selector === part.selector);
    if (bySelector) return bySelector.name;
  }
  return matchNameHint(part.nameHint ?? part.name, targets);
}

function addToGroup(groups: Map<string, SourcedItem[]>, name: string, entry: SourcedItem): void {
  groups.set(name, [...(groups.get(name) ?? []), entry]);
}

function buildItem(name: string, group: SourcedItem[]): ApiItem {
  const fieldSources: Record<string, SourceName> = {};
  const picked: Record<string, unknown> = {};
  for (const [field, order] of Object.entries(ITEM_FIELD_ORDER)) {
    const candidates = group.map(({ source, part }) => ({ source, value: (part as unknown as Record<string, unknown>)[field] }));
    const winner = pickField(candidates, order);
    if (!winner) continue;
    picked[field] = winner.value;
    fieldSources[field] = winner.source;
  }
  const apiItem: ApiItem = {
    ...(picked as Partial<ApiItem>),
    name,
    kind: (picked['kind'] as ItemKind | undefined) ?? 'class',
    inputs: mergeInputs(group.map(({ source, part }) => ({ source, members: part.inputs ?? [] }))),
    outputs: mergeOutputs(group.map(({ source, part }) => ({ source, members: part.outputs ?? [] }))),
    slots: mergeSlots(group),
    methods: (picked['methods'] as ApiItem['methods'] | undefined) ?? [],
    sources: sortSources(group.map((entry) => entry.source)),
    fieldSources,
  };
  return removeEmptyFields(apiItem);
}

function mergeSlots(group: SourcedItem[]): ContentSlot[] {
  const base = pickField(group.map(({ source, part }) => ({ source, value: part.slots })), SHAPE_ORDER)?.value ?? [];
  return base.map((slot) => {
    const described = group.flatMap(({ part }) => part.slots ?? []).find((other) => other.selector === slot.selector && other.description);
    return described ? { selector: slot.selector, description: described.description } : { selector: slot.selector };
  });
}

function removeEmptyFields(apiItem: ApiItem): ApiItem {
  for (const [key, value] of Object.entries(apiItem)) {
    if (value === undefined) delete (apiItem as unknown as Record<string, unknown>)[key];
  }
  return apiItem;
}
