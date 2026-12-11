/**
 * The rule for internal entry points: an import path with a `private` or
 * `testing` segment after the package name (`@angular/cdk/testing`,
 * `@angular/cdk/coercion/private`). The list and search tools hide their
 * items by default; `get_component` still finds them by name.
 */
import type { ApiItem } from './library-model.js';

const INTERNAL_SEGMENTS = new Set(['private', 'testing']);

/** Returns true when the import path is an internal entry point of the library. */
export function isInternalImportPath(importPath: string | undefined, libraryName: string): boolean {
  if (!importPath || !importPath.startsWith(`${libraryName}/`)) return false;
  return importPath
    .slice(libraryName.length + 1)
    .split('/')
    .some((segment) => INTERNAL_SEGMENTS.has(segment));
}

/** Returns true when the item comes from an internal entry point. */
export function isInternalItem(apiItem: ApiItem, libraryName: string): boolean {
  return isInternalImportPath(apiItem.importPath, libraryName);
}
