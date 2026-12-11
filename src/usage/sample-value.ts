/**
 * Writes the binding of one input in a template, from a given value or from
 * a sample value that fits the input type.
 */
import type { InputMember } from '../model/library-model.js';

/** One binding in a template, and the class field it needs (if any). */
export interface InputBinding {
  attribute: string;
  /** A class field for the binding, for example `readonly items = [...]`. */
  field?: { name: string; initializer: string; type?: string };
}

/** Writes the binding for an input. `value` is undefined when there is no given value. */
export function writeInputBinding(input: Pick<InputMember, 'name' | 'type' | 'api'>, value: unknown): InputBinding {
  const fieldName = toFieldName(input.name);
  if (input.api === 'model') {
    return { attribute: `[(${input.name})]="${fieldName}"`, field: { name: fieldName, initializer: toLiteral(value ?? sampleFor(input.type)), type: input.type } };
  }
  const chosen = value === undefined ? sampleFor(input.type) : value;
  if (typeof chosen === 'string' && acceptsString(input.type) && !needsBinding(chosen)) {
    return { attribute: `${input.name}="${escapeAttribute(chosen)}"` };
  }
  if (typeof chosen === 'boolean' || typeof chosen === 'number' || chosen === null) {
    return { attribute: `[${input.name}]="${String(chosen)}"` };
  }
  if (typeof chosen === 'string' && !needsBinding(chosen)) {
    return { attribute: `[${input.name}]="'${chosen.replace(/'/g, "\\'").replace(/"/g, '&quot;')}'"` };
  }
  return {
    attribute: `[${input.name}]="${fieldName}"`,
    field: { name: fieldName, initializer: chosen === undefined ? 'undefined!' : toLiteral(chosen), type: input.type },
  };
}

/** Returns a sample value for a type, or undefined when there is no simple one. */
export function sampleFor(type: string | undefined): unknown {
  if (!type) return 'text';
  const clean = type.replace(/\s*\|\s*(null|undefined)\b/g, '').trim();
  const literal = /^(?:'([^']*)'|"([^"]*)")/.exec(clean);
  if (literal) return literal[1] ?? literal[2];
  if (/^(string)\b/.test(clean)) return 'text';
  if (/^(boolean|BooleanInput)\b/.test(clean)) return true;
  if (/^(number|NumberInput)\b/.test(clean)) return 1;
  if (/\[\]$|^Array</.test(clean)) return [];
  return undefined;
}

/** Returns true when a type accepts a plain string attribute. */
export function acceptsString(type: string | undefined): boolean {
  if (!type) return true;
  return /\bstring\b|^\s*['"]|\|\s*['"]|BooleanInput|NumberInput/.test(type);
}

/** Writes a value as a TypeScript literal. */
export function toLiteral(value: unknown): string {
  if (value === undefined) return 'undefined';
  if (typeof value === 'string') return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  try {
    return JSON.stringify(value) ?? 'undefined';
  } catch {
    return 'undefined';
  }
}

function needsBinding(value: string): boolean {
  return value.includes('{{') || value.includes('\n');
}

function escapeAttribute(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

function toFieldName(name: string): string {
  const camel = name.replace(/[-.](\w)/g, (_match, letter: string) => letter.toUpperCase());
  return /^[A-Za-z_$][\w$]*$/.test(camel) ? camel : `value${camel.replace(/\W/g, '')}`;
}
