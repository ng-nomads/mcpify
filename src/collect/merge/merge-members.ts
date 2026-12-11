/**
 * Merges the inputs or outputs of one item from all sources.
 * When the package (or the shipped file) lists the members, that list is the
 * public API: a member that only a docs source knows is dropped.
 */
import type { InputMember, OutputMember, SourceName } from '../../model/library-model.js';
import type { PartialInput, PartialOutput } from '../../model/source-result.js';
import { API_SOURCES, DEFAULT_ORDER, SHAPE_ORDER, TEXT_ORDER, pickField, sortSources } from './field-priority.js';

type AnyMember = PartialInput | PartialOutput;

/** The members of one source. */
export interface SourcedMembers<T extends AnyMember> {
  source: SourceName;
  members: T[];
}

/** The field order of each member field. */
const MEMBER_FIELD_ORDER: Record<string, SourceName[]> = {
  property: SHAPE_ORDER,
  type: SHAPE_ORDER,
  required: SHAPE_ORDER,
  api: SHAPE_ORDER,
  fromModel: SHAPE_ORDER,
  description: TEXT_ORDER,
  deprecated: TEXT_ORDER,
  defaultValue: DEFAULT_ORDER,
};

/** Merges inputs. */
export function mergeInputs(lists: Array<SourcedMembers<PartialInput>>): InputMember[] {
  return mergeMembers(lists) as InputMember[];
}

/** Merges outputs. */
export function mergeOutputs(lists: Array<SourcedMembers<PartialOutput>>): OutputMember[] {
  return mergeMembers(lists) as OutputMember[];
}

function mergeMembers<T extends AnyMember>(lists: Array<SourcedMembers<T>>): Array<T & { sources: SourceName[] }> {
  const ordered = [...lists].sort((a, b) => SHAPE_ORDER.indexOf(a.source) - SHAPE_ORDER.indexOf(b.source));
  const authority = ordered.find((list) => API_SOURCES.has(list.source) && list.members.length > 0);
  const names = authority ? authority.members.map((member) => member.name) : collectNames(ordered);
  return names.map((name) => {
    const base = authority?.members.find((member) => member.name === name);
    const matches = ordered.flatMap((list) => {
      const member = list.members.find((candidate) => isSameMember(candidate, name, base));
      return member ? [{ source: list.source, member }] : [];
    });
    const merged: Record<string, unknown> = { name };
    for (const [field, order] of Object.entries(MEMBER_FIELD_ORDER)) {
      const picked = pickField(matches.map((match) => ({ source: match.source, value: (match.member as Record<string, unknown>)[field] })), order);
      if (picked) merged[field] = picked.value;
    }
    if (merged['required'] === true) delete merged['defaultValue'];
    merged['sources'] = sortSources(matches.map((match) => match.source));
    return merged as unknown as T & { sources: SourceName[] };
  });
}

function collectNames<T extends AnyMember>(lists: Array<SourcedMembers<T>>): string[] {
  const names: string[] = [];
  for (const list of lists) {
    for (const member of list.members) if (!names.includes(member.name)) names.push(member.name);
  }
  return names;
}

/** A docs source can name a member by its public name or by its class property. */
function isSameMember(candidate: AnyMember, name: string, base: AnyMember | undefined): boolean {
  if (candidate.name === name) return true;
  if (!base?.property) return false;
  return candidate.name === base.property || candidate.property === base.property;
}
