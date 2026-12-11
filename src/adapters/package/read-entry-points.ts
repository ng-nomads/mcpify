/**
 * Reads the entry points (import paths) of a package from `package.json`.
 * It reads the `exports` map first. Old packages without `exports` use
 * `typings`/`module` and one `package.json` per secondary entry point.
 */
import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { EntryPoint } from '../../model/library-model.js';
import { isFile, readJsonFile, resolveInside } from '../../shared/files/read-text-file.js';
import type { PackageJson } from '../source-adapter.js';

const MODULE_CONDITIONS = ['default', 'import', 'module', 'esm2022', 'fesm2022', 'esm2020', 'fesm2020', 'es2020', 'es2015'];
const TYPES_CONDITIONS = ['types', 'typings'];

/** Returns the entry points, the primary entry point first. */
export function readEntryPoints(packageDir: string, packageJson: PackageJson): EntryPoint[] {
  const name = packageJson.name ?? '';
  const fromExports = readExportsMap(packageDir, name, packageJson.exports);
  const entries = fromExports.length > 0 ? fromExports : readLegacyEntries(packageDir, name, packageJson);
  return entries.sort((a, b) => a.importPath.length - b.importPath.length || a.importPath.localeCompare(b.importPath));
}

function readExportsMap(packageDir: string, name: string, exportsField: unknown): EntryPoint[] {
  if (!exportsField || typeof exportsField !== 'object' || Array.isArray(exportsField)) return [];
  const entries: EntryPoint[] = [];
  for (const [key, target] of Object.entries(exportsField as Record<string, unknown>)) {
    if (!key.startsWith('.') || key.includes('*') || key.endsWith('.json') || key.endsWith('.css')) continue;
    const typesFile = pickFile(packageDir, target, TYPES_CONDITIONS);
    if (!typesFile) continue;
    entries.push({
      importPath: key === '.' ? name : `${name}/${key.replace(/^\.\//, '')}`,
      typesFile,
      moduleFile: pickFile(packageDir, target, MODULE_CONDITIONS),
    });
  }
  return entries;
}

function pickFile(packageDir: string, target: unknown, conditions: string[]): string | undefined {
  if (typeof target === 'string') {
    const isTypes = conditions === TYPES_CONDITIONS;
    if (isTypes !== target.endsWith('.d.ts')) return undefined;
    return existingFile(packageDir, target);
  }
  if (!target || typeof target !== 'object' || Array.isArray(target)) return undefined;
  const record = target as Record<string, unknown>;
  for (const condition of conditions) {
    const value = record[condition];
    const found = typeof value === 'string' ? existingFile(packageDir, value) : pickFile(packageDir, value, conditions);
    if (found) return found;
  }
  return undefined;
}

function readLegacyEntries(packageDir: string, name: string, packageJson: PackageJson): EntryPoint[] {
  const entries: EntryPoint[] = [];
  const primary = toLegacyEntry(packageDir, name, packageJson);
  if (primary) entries.push(primary);
  for (const folder of listSubFolders(packageDir, 2)) {
    const nested = readJsonFile<PackageJson>(join(folder, 'package.json'));
    if (!nested) continue;
    const importPath = `${name}/${relative(packageDir, folder).split('\\').join('/')}`;
    const entry = toLegacyEntry(folder, importPath, nested, packageDir);
    if (entry) entries.push(entry);
  }
  return entries;
}

function toLegacyEntry(folder: string, importPath: string, packageJson: PackageJson, packageDir = folder): EntryPoint | undefined {
  const types = packageJson.typings ?? packageJson.types;
  const typesFile = types ? existingFile(folder, types, packageDir) : undefined;
  if (!typesFile) return undefined;
  const moduleField = packageJson.module ?? packageJson.main;
  return { importPath, typesFile, moduleFile: moduleField ? existingFile(folder, moduleField, packageDir) : undefined };
}

function existingFile(folder: string, relativePath: string, packageDir = folder): string | undefined {
  const path = resolveInside(folder, relativePath);
  if (!path || !resolveInside(packageDir, path) || !isFile(path)) return undefined;
  return path;
}

function listSubFolders(root: string, maxDepth: number, depth = 1): string[] {
  if (depth > maxDepth) return [];
  let names: string[] = [];
  try {
    names = readdirSync(root, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && entry.name !== 'node_modules' && !entry.name.startsWith('.'))
      .map((entry) => entry.name);
  } catch {
    return [];
  }
  return names.flatMap((name) => {
    const folder = join(root, name);
    return [folder, ...listSubFolders(folder, maxDepth, depth + 1)];
  });
}
