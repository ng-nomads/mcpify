/**
 * Two entry points of a package can export a class with the same name. Then the name is not enough:
 * the id of such an item is `@acme/ui/card#CardComponent`.
 */
import type { ApiItem, Example, LibraryModel } from './library-model.js';

const readFullId = (apiItem: ApiItem): string => `${apiItem.importPath ?? ''}#${apiItem.name}`;

/** Returns the name, or the import path and the name when the name is there more than one time. */
export function readItemId(model: LibraryModel, apiItem: ApiItem): string {
  const isShared = model.items.some((other) => other !== apiItem && other.name === apiItem.name);
  return isShared ? readFullId(apiItem) : apiItem.name;
}

export const hasItemId = (apiItem: ApiItem, id: string): boolean => apiItem.name === id || readFullId(apiItem) === id;

/** An example from JSDoc knows its import path. Other examples know only the name. */
export function isExampleOf(example: Example, apiItem: ApiItem): boolean {
  return example.itemName === apiItem.name && (!example.importPath || example.importPath === apiItem.importPath);
}
