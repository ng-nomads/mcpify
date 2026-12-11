/**
 * Safe file reads for adapters. A read never follows a path out of its base
 * folder, and a large file is not read.
 */
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';

/** The largest file that an adapter reads (8 MB). */
export const MAX_FILE_BYTES = 8 * 1024 * 1024;

/** Returns true when `child` is `parent` or is inside it (after symlinks). */
export function isInside(parent: string, child: string): boolean {
  const realParent = toRealPath(parent);
  const realChild = toRealPath(child);
  const path = relative(realParent, realChild);
  return path === '' || (!path.startsWith('..') && !isAbsolute(path));
}

/**
 * Joins `relativePath` to `base`. Returns undefined when the result is
 * outside `base` (for example `../../etc/passwd` in a package.json field).
 */
export function resolveInside(base: string, relativePath: string): string | undefined {
  const target = resolve(base, relativePath);
  return isInside(base, target) ? target : undefined;
}

/** Reads a text file. Returns undefined when it is missing, not a file or too large. */
export function readTextFile(path: string, maxBytes = MAX_FILE_BYTES): string | undefined {
  try {
    const stats = statSync(path);
    if (!stats.isFile() || stats.size > maxBytes) return undefined;
    return readFileSync(path, 'utf8');
  } catch {
    return undefined;
  }
}

/** Reads and parses a JSON file. Returns undefined when it cannot. */
export function readJsonFile<T = unknown>(path: string, maxBytes = MAX_FILE_BYTES): T | undefined {
  const text = readTextFile(path, maxBytes);
  if (text === undefined) return undefined;
  try {
    return JSON.parse(text) as T;
  } catch {
    return undefined;
  }
}

/** Returns the first path in `candidates` (relative to `base`) that is a file. */
export function findFirstFile(base: string, candidates: string[]): string | undefined {
  for (const candidate of candidates) {
    const path = resolveInside(base, candidate);
    if (path && isFile(path)) return path;
  }
  return undefined;
}

/** Returns true when `path` is a file. */
export function isFile(path: string): boolean {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

/** Returns true when `path` is a folder. */
export function isFolder(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** Joins and keeps the path inside `base`, or returns undefined. */
export function joinInside(base: string, ...parts: string[]): string | undefined {
  return resolveInside(base, join(...parts));
}

function toRealPath(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    return existsSync(path) ? path : resolve(path);
  }
}
