/**
 * Writes the template slots and the public signals of one item for
 * `get_component`. Both come from the ngcode manifest; an item without them
 * gets no lines.
 */
import type { ApiItem, LibraryModel, TemplateSlot } from '../../model/library-model.js';
import { summarize } from '../../shared/text/clean-text.js';
import type { Detail } from './format-item.js';

/** Writes the "Template slots" section, or nothing. */
export function writeTemplateSlots(model: LibraryModel, apiItem: ApiItem, detail: Detail): string[] {
  const slots = apiItem.templateSlots ?? [];
  if (slots.length === 0) return [];
  return ['', '## Template slots (ng-template)', ...slots.map((slot) => writeTemplateSlot(model, slot, detail))];
}

/** Writes the "Public signals" section, or nothing. */
export function writeSignals(apiItem: ApiItem, detail: Detail): string[] {
  const signals = apiItem.signals ?? [];
  if (signals.length === 0) return [];
  const lines = signals.map((signal) => {
    const head = `- \`${signal.name}\`${signal.type ? `: \`${signal.type}\`` : ''}${signal.writable ? ' (writable)' : ''}`;
    const text = detail === 'full' ? signal.description : summarize(signal.description);
    return text ? `${head}: ${text}` : head;
  });
  return ['', '## Public signals', ...lines];
}

function writeTemplateSlot(model: LibraryModel, slot: TemplateSlot, detail: Detail): string {
  const flags = [slot.required ? 'required' : '', slot.multiple ? 'many' : ''].filter(Boolean);
  const locatorAttribute = readLocatorAttribute(model, slot);
  const parts = [`- \`${writeTemplateTag(slot, locatorAttribute)}\``, flags.length > 0 ? ` (${flags.join(', ')})` : ''];
  if (!locatorAttribute && slot.locator) parts.push(` found by \`${slot.locator}\``);
  parts.push(writeContext(slot));
  const text = detail === 'full' ? slot.description : summarize(slot.description);
  if (text) parts.push(`: ${text}`);
  return parts.join('');
}

/** Writes the `<ng-template>` tag that the parent uses: the ref name or the directive attribute, and the `let-` names. */
function writeTemplateTag(slot: TemplateSlot, locatorAttribute: string | undefined): string {
  const attributes = [locatorAttribute, ...writeLetAttributes(slot)].filter(Boolean);
  return `<ng-template${attributes.map((attribute) => ` ${attribute}`).join('')}>`;
}

/** `#footer` for a template ref name; the attribute of the directive selector for a directive class. */
function readLocatorAttribute(model: LibraryModel, slot: TemplateSlot): string | undefined {
  const locator = slot.locator ?? '';
  if (slot.locatorKind === 'ref') return `#${locator.replace(/^['"`]|['"`]$/g, '')}`;
  const selector = model.items.find((candidate) => candidate.name === locator)?.selector;
  return selector?.match(/^\[([^\]=]+)\]$/)?.[1];
}

function writeLetAttributes(slot: TemplateSlot): string[] {
  return (slot.context ?? []).map((property) => (property.name === '$implicit' ? 'let-value' : `let-${property.name}="${property.name}"`));
}

function writeContext(slot: TemplateSlot): string {
  const properties = (slot.context ?? []).map((property) => `${property.name}${property.type ? `: ${property.type}` : ''}`).join('; ');
  const text = [slot.contextType, properties ? `{ ${properties} }` : ''].filter(Boolean).join(' ');
  return text ? ` context \`${text}\`` : '';
}
