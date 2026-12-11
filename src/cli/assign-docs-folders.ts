/**
 * Gives each `--docs` folder to one library. A docs folder (for example a
 * built Storybook) belongs to one library only:
 *
 * - `--docs <package>=<dir>` names the library (repeatable);
 * - `--docs <dir>` is allowed only when mcpify serves exactly one library.
 */
import { isPackageName } from '../collect/locate-package.js';

/** One parsed `--docs` value. */
export interface DocsArgument {
  packageName?: string;
  folder: string;
}

/** Parses `<dir>` or `<package>=<dir>`. */
export function parseDocsArgument(value: string): DocsArgument {
  const separator = value.indexOf('=');
  if (separator > 0) {
    const packageName = value.slice(0, separator);
    const folder = value.slice(separator + 1);
    if (isPackageName(packageName) && folder) return { packageName, folder };
  }
  return { folder: value };
}

/** Returns the docs folders of each library. Throws when a folder has no clear library. */
export function assignDocsFolders(values: string[], libraryNames: string[]): Map<string, string[]> {
  const folders = new Map<string, string[]>(libraryNames.map((name) => [name, []]));
  for (const value of values) {
    const { packageName, folder } = parseDocsArgument(value);
    const owner = packageName ?? readOnlyLibrary(folder, libraryNames);
    const list = folders.get(owner);
    if (!list) {
      throw new Error(`--docs ${value}: "${owner}" is not served. Served: ${libraryNames.join(', ') || 'none'}.`);
    }
    list.push(folder);
  }
  return folders;
}

/** Writes the `--docs` values in the explicit `<package>=<dir>` form. */
export function toExplicitDocsArguments(values: string[], libraryNames: string[]): string[] {
  const explicit: string[] = [];
  for (const [name, folders] of assignDocsFolders(values, libraryNames)) {
    for (const folder of folders) explicit.push('--docs', `${name}=${folder}`);
  }
  return explicit;
}

function readOnlyLibrary(folder: string, libraryNames: string[]): string {
  if (libraryNames.length === 1) return libraryNames[0]!;
  const example = libraryNames[0] ?? '@acme/ui';
  throw new Error(
    `--docs ${folder} does not say which library it belongs to. With more than one library, use --docs <package>=<dir>, for example --docs ${example}=${folder}.`,
  );
}
