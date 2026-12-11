/**
 * Makes a model safe to publish: no absolute paths of the build machine.
 * Entry point files become relative to the package; source locations become
 * relative to the library repo (or only the file name when outside it).
 */
import { basename, isAbsolute, relative } from 'node:path';
import type { LibraryModel } from '../model/library-model.js';

/** Returns a copy of the model with relative paths. */
export function makePortableModel(model: LibraryModel, packageDir: string, repoRoot: string): LibraryModel {
  return {
    ...model,
    entryPoints: model.entryPoints.map((entry) => ({
      importPath: entry.importPath,
      typesFile: entry.typesFile ? toRelative(packageDir, entry.typesFile) : undefined,
      moduleFile: entry.moduleFile ? toRelative(packageDir, entry.moduleFile) : undefined,
    })),
    sources: model.sources.map((report) => ({
      ...report,
      locations: report.locations.map((location) => toRelative(repoRoot, location)),
      notes: report.notes.map((note) => note.split(repoRoot).join('.')),
    })),
  };
}

function toRelative(base: string, path: string): string {
  if (!isAbsolute(path)) return path;
  const relativePath = relative(base, path);
  if (relativePath.startsWith('..') || isAbsolute(relativePath)) return basename(path);
  return relativePath.split('\\').join('/');
}
