/**
 * Turns Storybook `argTypes` and `args` into inputs and outputs.
 * An argType with `action` or with the table category `outputs`/`events` is an output.
 * Only `table.defaultValue` is a default: an arg value is a story value, not a default.
 */
import type { PartialInput, PartialOutput } from '../../../model/source-result.js';
import { isCodeMarker, isPlainRecord, isReferenceMarker } from '../../../shared/ast/evaluate-literal.js';

const OUTPUT_CATEGORIES = new Set(['outputs', 'events']);
const NOT_INPUT_CATEGORIES = new Set(['outputs', 'events', 'methods', 'properties', 'view child', 'content child']);

/** The members found in argTypes and args. */
export interface ArgMembers {
  inputs: PartialInput[];
  outputs: PartialOutput[];
}

/** Maps the argTypes and args of a stories file to members. */
export function mapArgTypes(argTypes: Record<string, unknown>, args: Record<string, unknown>): ArgMembers {
  const members: ArgMembers = { inputs: [], outputs: [] };
  for (const [name, value] of Object.entries(argTypes)) {
    const argType = isPlainRecord(value) ? value : {};
    const table = isPlainRecord(argType['table']) ? argType['table'] : {};
    if (table['disable'] === true) continue;
    const category = typeof table['category'] === 'string' ? table['category'].toLowerCase() : '';
    const description = typeof argType['description'] === 'string' ? argType['description'] : undefined;
    if (argType['action'] !== undefined || OUTPUT_CATEGORIES.has(category)) {
      members.outputs.push({ name, description });
      continue;
    }
    if (NOT_INPUT_CATEGORIES.has(category)) continue;
    members.inputs.push({
      name,
      description,
      type: readArgType(argType, table),
      defaultValue: readDefault(table),
    });
  }
  for (const [name, value] of Object.entries(args)) {
    if (name in argTypes || isCodeMarker(value)) continue;
    members.inputs.push({ name });
  }
  return members;
}

/** Turns an arg value into source text, for example `'Save'` or `true`. */
export function toSourceText(value: unknown): string | undefined {
  if (value === undefined || isCodeMarker(value) || isReferenceMarker(value)) return undefined;
  if (typeof value === 'string') return `'${value.replace(/'/g, "\\'")}'`;
  try {
    return JSON.stringify(value);
  } catch {
    return undefined;
  }
}

function readArgType(argType: Record<string, unknown>, table: Record<string, unknown>): string | undefined {
  const summary = isPlainRecord(table['type']) ? table['type']['summary'] : undefined;
  if (typeof summary === 'string') return summary;
  const options = argType['options'];
  if (Array.isArray(options) && options.length > 0) {
    return options.map((option) => toSourceText(option) ?? String(option)).join(' | ');
  }
  const type = argType['type'];
  if (typeof type === 'string') return type;
  if (isPlainRecord(type) && typeof type['name'] === 'string') return type['name'];
  return undefined;
}

function readDefault(table: Record<string, unknown>): string | undefined {
  const defaultValue = table['defaultValue'];
  if (isPlainRecord(defaultValue) && typeof defaultValue['summary'] === 'string') return defaultValue['summary'];
  return undefined;
}
