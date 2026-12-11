/**
 * Finds files under a folder, with limits. It skips build and tool folders.
 */
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Folders that never hold docs sources. */
const SKIPPED_FOLDERS = new Set([
  'node_modules',
  '.git',
  '.angular',
  '.nx',
  '.cache',
  'coverage',
  'tmp',
  'storybook-static',
  '.neo-docs',
]);

export interface WalkOptions {
  /** Returns true for a file name to keep. */
  match: (fileName: string) => boolean;
  /** Folder names to skip, added to the default list. */
  skip?: string[];
  maxFiles?: number;
  maxDepth?: number;
}

/** The default number of files that a walk returns. */
export const MAX_WALK_FILES = 2000;

/** Returns the paths of the files under `root` that match. Sorted A to Z. */
export function walkFiles(root: string, options: WalkOptions): string[] {
  const maxFiles = options.maxFiles ?? MAX_WALK_FILES;
  const maxDepth = options.maxDepth ?? 10;
  const skipped = new Set([...SKIPPED_FOLDERS, ...(options.skip ?? [])]);
  const found: string[] = [];
  const pending: Array<{ folder: string; depth: number }> = [{ folder: root, depth: 0 }];
  while (pending.length > 0 && found.length < maxFiles) {
    const { folder, depth } = pending.shift()!;
    for (const entry of readFolder(folder)) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) {
        if (depth < maxDepth && !skipped.has(entry.name)) pending.push({ folder: path, depth: depth + 1 });
      } else if (entry.isFile() && options.match(entry.name)) {
        found.push(path);
        if (found.length >= maxFiles) break;
      }
    }
  }
  return found.sort();
}

function readFolder(folder: string) {
  try {
    return readdirSync(folder, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}
