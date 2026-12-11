/**
 * Writes a template for a component, directive or pipe from the model:
 * required inputs, given values, a few outputs and the content slots.
 */
import type { ApiItem } from '../model/library-model.js';
import { parseSelector, writeSlotElement } from './parse-selector.js';
import { writeInputBinding, type InputBinding } from './sample-value.js';

/** Options for a template. */
export interface TemplateOptions {
  /** Input values by public name. */
  values?: Record<string, unknown>;
  /** The number of outputs to bind (default 0). */
  outputCount?: number;
  /** Add an element for each content slot (default true). */
  includeSlots?: boolean;
  /** Type alias names to their text, so `AcmeButtonVariant` reads as `'filled' | 'text'`. */
  typeAliases?: Map<string, string>;
}

/** A template and the class members that it needs. */
export interface WrittenTemplate {
  html: string;
  fields: NonNullable<InputBinding['field']>[];
  handlers: Array<{ name: string; type?: string }>;
}

/** Writes the template. Returns undefined for an item without selector or pipe name. */
export function writeTemplate(apiItem: ApiItem, options: TemplateOptions = {}): WrittenTemplate | undefined {
  if (apiItem.kind === 'pipe' && apiItem.pipeName) {
    return { html: `{{ value | ${apiItem.pipeName} }}`, fields: [{ name: 'value', initializer: "'text'" }], handlers: [] };
  }
  if (!apiItem.selector) return undefined;
  const selector = parseSelector(apiItem.selector);
  const values = options.values ?? {};
  const fields: WrittenTemplate['fields'] = [];
  const attributes: string[] = [];
  const boundNames = new Set<string>();
  for (const input of apiItem.inputs) {
    const value = values[input.name] ?? (input.property ? values[input.property] : undefined);
    if (value === undefined && !input.required) continue;
    const type = input.type ? options.typeAliases?.get(input.type) ?? input.type : undefined;
    const binding = writeInputBinding({ ...input, type }, value);
    attributes.push(binding.attribute);
    if (binding.field) fields.push(binding.field);
    boundNames.add(input.name);
  }
  const selectorAttributes = selector.attributes
    .filter((attribute) => !boundNames.has(attribute.name))
    .map((attribute) => (attribute.value ? `${attribute.name}="${attribute.value}"` : attribute.name));
  const classAttribute = selector.classes.length > 0 ? [`class="${selector.classes.join(' ')}"`] : [];
  const handlers = apiItem.outputs
    .filter((output) => !output.fromModel)
    .slice(0, options.outputCount ?? 0)
    .map((output) => ({ name: toHandlerName(output.name), type: output.type, output: output.name }));
  const outputAttributes = handlers.map((handler) => `(${handler.output})="${handler.name}($event)"`);
  const tag = selector.element ?? 'div';
  const opening = [tag, ...selectorAttributes, ...classAttribute, ...attributes, ...outputAttributes].join(' ');
  const slots = options.includeSlots === false ? [] : apiItem.slots.map((slot) => writeSlotElement(slot.selector, '  '));
  const html = slots.length > 0 ? `<${opening}>\n${slots.join('\n')}\n</${tag}>` : `<${opening}></${tag}>`;
  return { html, fields, handlers: handlers.map(({ name, type }) => ({ name, type })) };
}

/** Reads the type aliases of a model: `type X = 'a' | 'b';` gives X to `'a' | 'b'`. */
export function readTypeAliases(items: ApiItem[]): Map<string, string> {
  const aliases = new Map<string, string>();
  for (const candidate of items) {
    if (candidate.kind !== 'type' || !candidate.signature) continue;
    const match = /^type\s+([\w$]+)\s*=\s*([\s\S]+?);?\s*$/.exec(candidate.signature.trim());
    if (match && match[1] === candidate.name) aliases.set(match[1], match[2]!.trim());
  }
  return aliases;
}

function toHandlerName(outputName: string): string {
  const clean = outputName.replace(/[^\w]+(\w)/g, (_match, letter: string) => letter.toUpperCase());
  return `on${clean.charAt(0).toUpperCase()}${clean.slice(1)}`;
}
