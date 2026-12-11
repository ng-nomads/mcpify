/**
 * Finds the neo-docs data folder and the `library.json` of one library.
 * One library: `data/library.json`. More than one: `data/site.json` lists the
 * libraries, and each has `data/libraries/<slug>/library.json`.
 */
import { dirname, join } from 'node:path';
import { findFirstFile, isFolder, readJsonFile, resolveInside } from '../../shared/files/read-text-file.js';

/** The neo-docs files of one library. */
export interface NeoDocsFiles {
  libraryFile: string;
  /** `guides.json` of the library or of the workspace, if present. */
  guidesFiles: string[];
}

const DATA_FOLDERS = ['.', 'data', 'dist/neo-docs/data', '.neo-docs/data', 'neo-docs/data', 'docs/data'];

interface SiteJson {
  libraries?: Array<{ slug?: string; name?: string }>;
}

/** Finds the neo-docs files in the folders. `libraryName` picks a library of a site. */
export function findNeoDocsData(folders: string[], libraryName: string | undefined): NeoDocsFiles | undefined {
  for (const folder of folders) {
    if (!isFolder(folder)) continue;
    for (const candidate of DATA_FOLDERS) {
      const dataFolder = resolveInside(folder, candidate);
      if (!dataFolder || !isFolder(dataFolder)) continue;
      const found = findInDataFolder(dataFolder, libraryName);
      if (found) return found;
    }
  }
  return undefined;
}

function findInDataFolder(dataFolder: string, libraryName: string | undefined): NeoDocsFiles | undefined {
  const siteFile = findFirstFile(dataFolder, ['site.json']);
  const site = siteFile ? readJsonFile<SiteJson>(siteFile) : undefined;
  const library = site?.libraries?.find((entry) => entry.name === libraryName) ?? site?.libraries?.[0];
  if (library?.slug) {
    const libraryFile = findFirstFile(dataFolder, [join('libraries', library.slug, 'library.json')]);
    if (libraryFile && isNeoDocsLibrary(libraryFile)) {
      const guidesFiles = [join(dirname(libraryFile), 'guides.json'), join(dataFolder, 'guides.json')];
      return { libraryFile, guidesFiles: guidesFiles.filter((file) => findFirstFile(dataFolder, [file])) };
    }
  }
  const libraryFile = findFirstFile(dataFolder, ['library.json']);
  if (!libraryFile || !isNeoDocsLibrary(libraryFile)) return undefined;
  const guidesFile = findFirstFile(dataFolder, ['guides.json']);
  return { libraryFile, guidesFiles: guidesFile ? [guidesFile] : [] };
}

function isNeoDocsLibrary(file: string): boolean {
  const json = readJsonFile<Record<string, unknown>>(file);
  return Boolean(json && typeof json['schemaVersion'] === 'string' && Array.isArray(json['entries']));
}
