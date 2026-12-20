/**
 * Holds the libraries that the server serves. Each library loads one time,
 * on first use, so the server answers `initialize` at once.
 */
import { hasItemId } from '../model/item-id.js';
import type { ApiItem, LibraryModel } from '../model/library-model.js';

/** Loads the model of one library. */
export type LibraryLoader = () => LibraryModel;

/** A found item and its library. */
export interface FoundItem {
  model: LibraryModel;
  apiItem: ApiItem;
}

/** The libraries of one server. */
export class LibraryStore {
  private loaded?: { models: LibraryModel[]; errors: string[] };

  constructor(private readonly loaders: LibraryLoader[]) {}

  /** Returns the libraries. `library` limits the result to one library name. */
  getLibraries(library?: string): LibraryModel[] {
    const { models } = this.load();
    if (!library) return models;
    const found = models.filter((model) => model.name === library);
    if (found.length === 0) {
      throw new Error(`Unknown library "${library}". Known: ${models.map((model) => model.name).join(', ') || 'none'}.`);
    }
    return found;
  }

  /** Returns the load errors (one per library that failed). */
  getErrors(): string[] {
    return this.load().errors;
  }

  /** Finds an item by class name, `importPath#name`, selector or pipe name. */
  findItem(name: string, library?: string): FoundItem | undefined {
    const models = this.getLibraries(library);
    for (const match of [matchExact, matchSelector, matchLoose]) {
      for (const model of models) {
        const apiItem = model.items.find((candidate) => match(candidate, name));
        if (apiItem) return { model, apiItem };
      }
    }
    return undefined;
  }

  private load(): { models: LibraryModel[]; errors: string[] } {
    if (this.loaded) return this.loaded;
    const models: LibraryModel[] = [];
    const errors: string[] = [];
    for (const loader of this.loaders) {
      try {
        models.push(loader());
      } catch (error) {
        errors.push(error instanceof Error ? error.message : String(error));
      }
    }
    this.loaded = { models, errors };
    return this.loaded;
  }
}

function matchExact(candidate: ApiItem, name: string): boolean {
  return hasItemId(candidate, name);
}

function matchSelector(candidate: ApiItem, name: string): boolean {
  const wanted = name.trim().replace(/^<|\/?>$/g, '').replace(/^\[|\]$/g, '');
  if (candidate.pipeName === wanted) return true;
  return (candidate.selector ?? '')
    .split(',')
    .map((selector) => selector.trim().replace(/^\[|\]$/g, ''))
    .includes(wanted);
}

function matchLoose(candidate: ApiItem, name: string): boolean {
  const wanted = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  const bare = candidate.name.toLowerCase();
  return bare === wanted || bare === `${wanted}component` || bare === `${wanted}directive` || bare === `${wanted}pipe`;
}
