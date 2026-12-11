/**
 * Maps neo-docs data (`library.json` schema 0.x) to partial items,
 * examples and pages. Field names follow the neo-docs extractor output.
 */
import { PLACEHOLDER_SELECTOR, type InputApi } from '../../model/library-model.js';
import type { PartialExample, PartialInput, PartialItem, PartialOutput, PartialPage } from '../../model/source-result.js';
import { toPlainText } from '../../shared/text/strip-html.js';
import { toSlug } from '../../shared/text/clean-text.js';

/** The fields of a neo-docs entry that mcpify reads. */
export interface NeoDocsEntry {
  id?: string;
  className?: string;
  exportName?: string;
  kind?: string;
  isPublic?: boolean;
  importFrom?: string;
  selector?: string;
  title?: string;
  doc?: string;
  deprecated?: boolean | string;
  inputs?: Array<{ name?: string; property?: string; type?: string; required?: boolean; default?: string; doc?: string; api?: string; deprecated?: boolean | string }>;
  outputs?: Array<{ name?: string; property?: string; type?: string; doc?: string; fromModel?: string }>;
  slots?: Array<{ select?: string; name?: string; doc?: string }>;
  docs?: Array<{ file?: string; kind?: string; html?: string }>;
}

/** The fields of a neo-docs example. */
export interface NeoDocsExample {
  id?: string;
  title?: string;
  description?: string;
  owner?: { entryId?: string };
  html?: string | null;
  code?: string | null;
}

/** Maps one entry. Returns undefined for a non-public entry. */
export function mapNeoDocsEntry(entry: NeoDocsEntry): PartialItem | undefined {
  const name = entry.exportName ?? entry.className;
  if (!name || entry.isPublic === false) return undefined;
  return {
    name,
    kind: entry.kind === 'directive' ? 'directive' : 'component',
    importPath: entry.importFrom,
    selector: entry.selector && entry.selector !== PLACEHOLDER_SELECTOR ? entry.selector : undefined,
    description: toPlainText(entry.doc),
    deprecated: readDeprecated(entry.deprecated),
    inputs: (entry.inputs ?? []).filter((input) => input.name).map(toInput),
    outputs: (entry.outputs ?? []).filter((output) => output.name).map(toOutput),
    slots: (entry.slots ?? []).map((slot) => ({ selector: slot.select ?? slot.name ?? '*', description: toPlainText(slot.doc) })),
  };
}

/** Returns the docs pages of an entry as plain text. */
export function readEntryPages(entry: NeoDocsEntry, itemName: string): PartialPage[] {
  return (entry.docs ?? []).flatMap((doc, index) => {
    const text = toPlainText(doc.html);
    if (!text) return [];
    const fileName = doc.file ?? `page-${index + 1}`;
    return [{ id: `${toSlug(itemName)}-${toSlug(fileName)}`, title: `${itemName}: ${doc.kind ?? fileName}`, text, itemName, file: doc.file, source: 'neo-docs' as const }];
  });
}

/** Maps one example. `namesById` maps entry ids to item names. */
export function mapNeoDocsExample(example: NeoDocsExample, namesById: Map<string, string>): PartialExample | undefined {
  if (!example.id || (!example.html && !example.code)) return undefined;
  return {
    id: `neo-docs-${example.id}`,
    title: example.title ?? example.id,
    itemName: example.owner?.entryId ? namesById.get(example.owner.entryId) : undefined,
    description: toPlainText(example.description),
    html: example.html ?? undefined,
    ts: example.code ?? undefined,
    source: 'neo-docs',
  };
}

function toInput(input: NonNullable<NeoDocsEntry['inputs']>[number]): PartialInput {
  return {
    name: input.name!,
    property: input.property,
    type: input.type,
    required: input.required || undefined,
    defaultValue: input.default,
    description: toPlainText(input.doc),
    deprecated: readDeprecated(input.deprecated),
    api: readInputApi(input.api),
  };
}

function toOutput(output: NonNullable<NeoDocsEntry['outputs']>[number]): PartialOutput {
  return {
    name: output.name!,
    property: output.property,
    type: output.type,
    description: toPlainText(output.doc),
    fromModel: output.fromModel ? true : undefined,
  };
}

function readInputApi(api: string | undefined): InputApi | undefined {
  if (api === 'signal' || api === 'model' || api === 'decorator') return api;
  return undefined;
}

function readDeprecated(value: boolean | string | undefined): string | undefined {
  if (typeof value === 'string' && value) return value;
  return value === true ? 'Deprecated.' : undefined;
}
