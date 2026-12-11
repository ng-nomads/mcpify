/**
 * The merge rule "best source wins per field". Each field group has an order
 * of sources. The first source in the order that has a value wins.
 */
import type { SourceName } from '../../model/library-model.js';

/** The public API shape: the installed package is the truth. */
export const SHAPE_ORDER: SourceName[] = ['package', 'shipped', 'neo-docs', 'compodoc', 'storybook'];

/** Text for people: the author build and docs tools have the best text. */
export const TEXT_ORDER: SourceName[] = ['shipped', 'neo-docs', 'package', 'compodoc', 'storybook'];

/** Default values: neo-docs reads them from source; the package often has only an expression. */
export const DEFAULT_ORDER: SourceName[] = ['neo-docs', 'shipped', 'package', 'compodoc', 'storybook'];

/** The sources that know the public API. */
export const API_SOURCES = new Set<SourceName>(['package', 'shipped']);

/** One value and the source that gave it. */
export interface SourcedValue<T> {
  source: SourceName;
  value: T | undefined;
}

/** Returns true when a value counts as "has a value". */
export function hasValue(value: unknown): boolean {
  if (value === undefined || value === null || value === '') return false;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

/** Picks the first value in the source order. Returns undefined when no source has a value. */
export function pickField<T>(candidates: Array<SourcedValue<T>>, order: SourceName[]): SourcedValue<T> | undefined {
  for (const source of order) {
    const found = candidates.find((candidate) => candidate.source === source && hasValue(candidate.value));
    if (found) return found;
  }
  return undefined;
}

/** Returns the sources in `order`, each one time. */
export function sortSources(sources: Iterable<SourceName>): SourceName[] {
  const unique = new Set(sources);
  return SHAPE_ORDER.filter((source) => unique.has(source));
}
