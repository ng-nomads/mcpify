/**
 * Reads a built Storybook index: `index.json` (Storybook 7+) or
 * `stories.json` (Storybook 6). It lists every story and docs entry.
 */
import { dirname, join } from 'node:path';
import { findFirstFile, isFolder, readJsonFile } from '../../shared/files/read-text-file.js';

/** One entry of the index. */
export interface StoryIndexEntry {
  id: string;
  type: 'story' | 'docs';
  title: string;
  name: string;
  importPath?: string;
  tags: string[];
}

/** A Storybook index and the folder that its import paths are relative to. */
export interface StoryIndex {
  file: string;
  /** Import paths (`./src/button.stories.ts`) are relative to this folder. */
  projectRoot: string;
  entries: StoryIndexEntry[];
}

const INDEX_CANDIDATES = [
  'storybook-static/index.json',
  'storybook-static/stories.json',
  'index.json',
  'stories.json',
  'docs/storybook/index.json',
  'dist/storybook/index.json',
];

/** Finds and reads the first Storybook index in the folders. */
export function readStoryIndex(folders: string[]): StoryIndex | undefined {
  for (const folder of folders) {
    if (!isFolder(folder)) continue;
    const file = findFirstFile(folder, INDEX_CANDIDATES);
    if (!file) continue;
    const entries = parseIndex(readJsonFile(file));
    if (!entries) continue;
    const indexFolder = dirname(file);
    const projectRoot = indexFolder === folder ? folder : dirname(indexFolder);
    return { file, projectRoot, entries };
  }
  return undefined;
}

/** Returns the import path as an absolute path, or undefined. */
export function resolveImportPath(index: StoryIndex, importPath: string | undefined): string | undefined {
  if (!importPath) return undefined;
  return join(index.projectRoot, importPath);
}

function parseIndex(json: unknown): StoryIndexEntry[] | undefined {
  if (!json || typeof json !== 'object') return undefined;
  const record = json as Record<string, unknown>;
  const raw = (record['entries'] ?? record['stories']) as Record<string, Record<string, unknown>> | undefined;
  if (!raw || typeof raw !== 'object' || typeof record['v'] !== 'number') return undefined;
  const entries: StoryIndexEntry[] = [];
  for (const [id, entry] of Object.entries(raw)) {
    if (!entry || typeof entry !== 'object') continue;
    const title = String(entry['title'] ?? entry['kind'] ?? '');
    const name = String(entry['name'] ?? entry['story'] ?? '');
    if (!title) continue;
    const parameters = entry['parameters'] as Record<string, unknown> | undefined;
    const isDocs = entry['type'] === 'docs' || parameters?.['docsOnly'] === true;
    entries.push({
      id,
      type: isDocs ? 'docs' : 'story',
      title,
      name,
      importPath: typeof entry['importPath'] === 'string' ? entry['importPath'] : undefined,
      tags: Array.isArray(entry['tags']) ? entry['tags'].map(String) : [],
    });
  }
  return entries;
}
