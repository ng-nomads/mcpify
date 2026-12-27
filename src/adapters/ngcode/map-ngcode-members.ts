/**
 * Maps the members of one manifest component to the mcpify model: inputs,
 * outputs, content slots, template slots and signals. A member without a name
 * is left out. Text goes through `cleanText`, because the file is untrusted.
 */
import type { ContentSlot, InputApi, SignalMember, TemplateContextProperty, TemplateSlot } from '../../model/library-model.js';
import type { PartialInput, PartialOutput } from '../../model/source-result.js';
import { cleanText } from '../../shared/text/clean-text.js';
import type { NgcodeComponent, NgcodeInput, NgcodeOutput, NgcodeQuery, NgcodeSignal } from './ngcode-manifest-types.js';

const INPUT_APIS = new Set<string>(['signal', 'model', 'decorator']);

/** Returns the value when it is a list, else an empty list. */
export const asList = <T>(value: T[] | undefined): T[] => (Array.isArray(value) ? value : []);

/** Returns the text when it is a string that is not empty, else undefined. */
export function readText(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const text = cleanText(value);
  return text || undefined;
}

/** Returns code as written (no clean-up), when it is a string that is not blank. */
export const readCode = (value: unknown): string | undefined => (typeof value === 'string' && value.trim() ? value : undefined);

const readFlag = (value: unknown): boolean | undefined => (typeof value === 'boolean' ? value : undefined);

export function mapInputs(component: NgcodeComponent): PartialInput[] {
  return asList(component.inputs).filter((input) => readText(input.name)).map(mapInput);
}

function mapInput(input: NgcodeInput): PartialInput {
  return {
    name: readText(input.name)!,
    property: readText(input.property),
    type: readText(input.type),
    required: readFlag(input.required),
    defaultValue: readText(input.defaultValue),
    description: readText(input.description),
    deprecated: readText(input.deprecated),
    api: INPUT_APIS.has(input.api ?? '') ? (input.api as InputApi) : undefined,
  };
}

export function mapOutputs(component: NgcodeComponent): PartialOutput[] {
  return asList(component.outputs).filter((output) => readText(output.name)).map(mapOutput);
}

function mapOutput(output: NgcodeOutput): PartialOutput {
  return {
    name: readText(output.name)!,
    property: readText(output.property),
    type: readText(output.type),
    fromModel: output.fromModel === true ? true : undefined,
    description: readText(output.description),
  };
}

export function mapSlots(component: NgcodeComponent): ContentSlot[] {
  return asList(component.slots)
    .filter((slot) => readText(slot.selector))
    .map((slot) => withoutEmpty({ selector: readText(slot.selector)!, description: readText(slot.description) }));
}

/** Only the queries that read a `TemplateRef` are template slots. */
export function mapTemplateSlots(component: NgcodeComponent): TemplateSlot[] {
  return asList(component.queries).filter((query) => query.template === true && readText(query.property)).map(mapTemplateSlot);
}

function mapTemplateSlot(query: NgcodeQuery): TemplateSlot {
  return withoutEmpty({
    property: readText(query.property)!,
    locator: readText(query.locator),
    locatorKind: query.locatorKind === 'type' || query.locatorKind === 'ref' ? query.locatorKind : undefined,
    multiple: readFlag(query.multiple),
    required: readFlag(query.required),
    contextType: readText(query.context?.type),
    context: mapContext(query),
    description: readText(query.description),
  });
}

function mapContext(query: NgcodeQuery): TemplateContextProperty[] | undefined {
  const properties = asList(query.context?.properties).filter((property) => readText(property.name));
  if (properties.length === 0) return undefined;
  return properties.map((property) => withoutEmpty({ name: readText(property.name)!, type: readText(property.type) }));
}

export function mapSignals(component: NgcodeComponent): SignalMember[] {
  return asList(component.signals).filter((signal) => readText(signal.name)).map(mapSignal);
}

function mapSignal(signal: NgcodeSignal): SignalMember {
  return withoutEmpty({
    name: readText(signal.name)!,
    type: readText(signal.type),
    writable: readFlag(signal.writable),
    description: readText(signal.description),
  });
}

/** Removes the fields that are undefined, so the JSON model has no empty keys. */
export function withoutEmpty<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, field]) => field !== undefined)) as T;
}
