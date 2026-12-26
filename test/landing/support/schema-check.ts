/**
 * A small JSON Schema check for the data files of the flow page (no dependency).
 * It knows only the keywords that the schemas use, and it throws on any other keyword,
 * so that a schema never has a rule that the test does not check.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type Schema = Record<string, any>;

interface Context {
  folder: string;
  file: string;
  path: string;
  errors: string[];
}

const NOTES = new Set(['$schema', '$id', '$defs', 'title', 'description']);
const KEYWORDS = new Set(['$ref', 'type', 'enum', 'minLength', 'pattern', 'anyOf', 'required', 'properties',
  'additionalProperties', 'minProperties', 'items', 'minItems']);

/** The errors of `value` against the schema file `file` in `folder`. An empty list means valid. */
export function schemaErrors(folder: string, file: string, value: unknown): string[] {
  const context: Context = { folder, file, path: '$', errors: [] };
  check(value, readSchema(folder, file), context);
  return context.errors;
}

function readSchema(folder: string, file: string): Schema {
  return JSON.parse(readFileSync(join(folder, file), 'utf8'));
}

/** "#/$defs/x" or "other.schema.json#/$defs/x" -> the schema and its file. */
function resolveRef(ref: string, context: Context): [Schema, string] {
  const [name, pointer = ''] = ref.split('#');
  const file = name || context.file;
  let node: any = readSchema(context.folder, file);
  for (const part of pointer.split('/').filter(Boolean)) node = node?.[part];
  if (!node) throw new Error(`Unknown $ref ${ref} in ${context.file}`);
  return [node, file];
}

function check(value: unknown, schema: Schema, context: Context): void {
  for (const key of Object.keys(schema)) {
    if (!NOTES.has(key) && !KEYWORDS.has(key)) throw new Error(`The schema check does not know "${key}" (${context.file})`);
  }
  if (schema.$ref) {
    const [target, file] = resolveRef(schema.$ref, context);
    check(value, target, { ...context, file });
  }
  const fail = (text: string): void => {
    context.errors.push(`${context.path}: ${text}`);
  };
  if (schema.type && !hasType(value, schema.type)) return fail(`must be ${schema.type}`);
  if (schema.enum && !schema.enum.includes(value)) fail(`must be one of ${schema.enum.join(', ')}`);
  if (schema.anyOf && !schema.anyOf.some((option: Schema) => passes(value, option, context))) fail('matches no allowed form');
  if (typeof value === 'string') checkString(value, schema, fail);
  if (Array.isArray(value)) checkArray(value, schema, context, fail);
  else if (isObject(value)) checkObject(value, schema, context, fail);
}

function passes(value: unknown, schema: Schema, context: Context): boolean {
  const inner = { ...context, errors: [] };
  check(value, schema, inner);
  return inner.errors.length === 0;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function hasType(value: unknown, type: string): boolean {
  if (type === 'object') return isObject(value);
  if (type === 'array') return Array.isArray(value);
  return typeof value === type;
}

function checkString(value: string, schema: Schema, fail: (text: string) => void): void {
  if (schema.minLength !== undefined && value.length < schema.minLength) fail('is too short');
  if (schema.pattern && !new RegExp(schema.pattern).test(value)) fail(`must match ${schema.pattern}`);
}

function checkArray(value: unknown[], schema: Schema, context: Context, fail: (text: string) => void): void {
  if (schema.minItems !== undefined && value.length < schema.minItems) fail(`needs ${schema.minItems} items or more`);
  if (!schema.items) return;
  value.forEach((item, index) => check(item, schema.items, { ...context, path: `${context.path}[${index}]` }));
}

function checkObject(value: Record<string, unknown>, schema: Schema, context: Context, fail: (text: string) => void): void {
  for (const key of schema.required ?? []) if (!(key in value)) fail(`needs "${key}"`);
  if (schema.minProperties !== undefined && Object.keys(value).length < schema.minProperties) fail('has too few keys');
  for (const [key, item] of Object.entries(value)) {
    const inner = { ...context, path: `${context.path}.${key}` };
    const known = schema.properties?.[key];
    if (known) check(item, known, inner);
    else if (schema.additionalProperties === false) fail(`has an unknown key "${key}"`);
    else if (isObject(schema.additionalProperties)) check(item, schema.additionalProperties, inner);
  }
}
