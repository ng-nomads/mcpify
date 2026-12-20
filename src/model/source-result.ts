/**
 * The output of one adapter: a partial library model.
 * The merge step (`src/collect/merge`) joins the results into one `LibraryModel`.
 */
import type {
  ApiItem,
  DocPage,
  EntryPoint,
  Example,
  InputMember,
  LibraryModel,
  OutputMember,
  SourceName,
  SourceReport,
} from './library-model.js';

/** An input as an adapter gives it. The merge step sets `sources`. */
export type PartialInput = Omit<InputMember, 'sources'> & { sources?: InputMember['sources'] };

/** An output as an adapter gives it. The merge step sets `sources`. */
export type PartialOutput = Omit<OutputMember, 'sources'> & { sources?: OutputMember['sources'] };

/** An item as an adapter gives it. Only `name` is necessary. */
export interface PartialItem
  extends Partial<Omit<ApiItem, 'inputs' | 'outputs' | 'sources' | 'fieldSources'>> {
  name: string;
  inputs?: PartialInput[];
  outputs?: PartialOutput[];
  /**
   * A story title or a selector, when the adapter does not know the class name.
   * The merge step finds the item with a name rule.
   */
  nameHint?: string;
  /** The base classes in this package, from the nearest to the farthest. Only the package adapter uses it. */
  baseClasses?: string[];
}

/** An example whose item is known only by a hint (for example a story title). */
export type PartialExample = Example & { itemHint?: string };

/** A page whose item is known only by a hint. */
export type PartialPage = DocPage & { itemHint?: string };

/** The library fields that an adapter can give. */
export type LibraryFields = Partial<
  Pick<LibraryModel, 'name' | 'version' | 'description' | 'angularVersion'>
> & { entryPoints?: EntryPoint[] };

/** The output of one adapter. */
export interface SourceResult {
  source: SourceName;
  report: SourceReport;
  library: LibraryFields;
  items: PartialItem[];
  examples: PartialExample[];
  pages: PartialPage[];
}

/** Makes an empty result for a source that found nothing. */
export function createEmptyResult(source: SourceName, notes: string[] = []): SourceResult {
  return {
    source,
    report: { source, found: false, locations: [], counts: {}, notes },
    library: {},
    items: [],
    examples: [],
    pages: [],
  };
}

/** Counts the items of a result by kind, for the source report. */
export function countItems(items: PartialItem[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const partialItem of items) {
    const kind = partialItem.kind ?? 'unknown';
    counts[kind] = (counts[kind] ?? 0) + 1;
  }
  return counts;
}
