/**
 * The `storybook` adapter. It reads a built Storybook index, the CSF stories
 * files and the MDX docs files that it can find in the docs folders.
 */
import { basename, resolve } from 'node:path';
import type { PartialExample, PartialItem, SourceResult } from '../../model/source-result.js';
import { createEmptyResult } from '../../model/source-result.js';
import { readTextFile } from '../../shared/files/read-text-file.js';
import { walkFiles } from '../../shared/files/walk-files.js';
import { toSlug } from '../../shared/text/clean-text.js';
import type { AdapterContext, SourceAdapter } from '../source-adapter.js';
import { readCsfFile, type CsfFile } from './csf/read-csf-file.js';
import { mapArgTypes } from './csf/map-arg-types.js';
import type { CsfStory } from './csf/read-story-parts.js';
import { readMdxPage } from './read-mdx-page.js';
import { readStoryIndex, resolveImportPath, type StoryIndex } from './read-story-index.js';

const STORIES_FILE = /\.stories\.(ts|mts|js|mjs)$/;

/** Reads Storybook data from the docs folders and the package folder. */
export const storybookAdapter: SourceAdapter = {
  source: 'storybook',
  read(context: AdapterContext): SourceResult {
    const result = createEmptyResult('storybook');
    const folders = [...context.docsDirs, ...(context.packageDir ? [context.packageDir] : [])];
    const index = readStoryIndex(folders);
    if (index) result.report.locations.push(index.file);
    const csfFiles = readStoriesFiles(context.docsDirs, index);
    const titles = readTitlesByFile(index);
    for (const csf of csfFiles) addCsfFile(result, csf, titles.get(resolve(csf.file)));
    addIndexOnlyStories(result, index, new Set(csfFiles.map((csf) => resolve(csf.file))));
    addMdxPages(result, context.docsDirs, csfFiles);
    result.report.counts = {
      indexEntries: index?.entries.length ?? 0,
      storiesFiles: csfFiles.length,
      stories: result.examples.length,
      components: result.items.length,
      mdxPages: result.pages.length,
    };
    result.report.locations.push(...csfFiles.slice(0, 20).map((csf) => csf.file));
    result.report.found = Boolean(index) || csfFiles.length > 0 || result.pages.length > 0;
    return result;
  },
};

function readStoriesFiles(docsDirs: string[], index: StoryIndex | undefined): CsfFile[] {
  const paths = new Set<string>();
  for (const entry of index?.entries ?? []) {
    const path = resolveImportPath(index!, entry.importPath);
    if (path && STORIES_FILE.test(path)) paths.add(resolve(path));
  }
  for (const folder of docsDirs) {
    for (const path of walkFiles(folder, { match: (name) => STORIES_FILE.test(name) })) paths.add(resolve(path));
  }
  const files: CsfFile[] = [];
  for (const path of [...paths].sort()) {
    const text = readTextFile(path);
    const csf = text ? readCsfFile(path, text) : undefined;
    if (csf) files.push(csf);
  }
  return files;
}

function readTitlesByFile(index: StoryIndex | undefined): Map<string, string> {
  const titles = new Map<string, string>();
  for (const entry of index?.entries ?? []) {
    const path = resolveImportPath(index!, entry.importPath);
    if (path) titles.set(resolve(path), entry.title);
  }
  return titles;
}

function addCsfFile(result: SourceResult, csf: CsfFile, indexTitle: string | undefined): void {
  const title = csf.title ?? indexTitle ?? basename(csf.file).replace(STORIES_FILE, '');
  const members = mapArgTypes(csf.argTypes, csf.args);
  const component: PartialItem = {
    name: csf.componentName ?? title.split('/').pop()!.trim(),
    nameHint: csf.componentName ? undefined : title,
    description: csf.description,
    inputs: members.inputs,
    outputs: members.outputs,
  };
  result.items.push(component);
  for (const story of csf.stories) result.examples.push(toExample(title, story, csf));
}

function toExample(title: string, story: CsfStory, csf: CsfFile): PartialExample {
  return {
    id: `${toSlug(title)}--${toSlug(story.exportName)}`,
    title: `${title} / ${story.name}`,
    itemName: csf.componentName,
    itemHint: csf.componentName ? undefined : title,
    description: story.description,
    html: story.template ?? (story.sourceCode && /^\s*</.test(story.sourceCode) ? story.sourceCode : undefined),
    ts: story.sourceCode && !/^\s*</.test(story.sourceCode) ? story.sourceCode : undefined,
    args: { ...csf.args, ...story.args },
    source: 'storybook',
  };
}

function addIndexOnlyStories(result: SourceResult, index: StoryIndex | undefined, parsedFiles: Set<string>): void {
  for (const entry of index?.entries ?? []) {
    if (entry.type !== 'story') continue;
    const path = resolveImportPath(index!, entry.importPath);
    if (path && parsedFiles.has(resolve(path))) continue;
    result.examples.push({
      id: entry.id,
      title: `${entry.title} / ${entry.name}`,
      itemHint: entry.title,
      description: 'Listed in the Storybook index. The stories file was not found, so there is no code.',
      source: 'storybook',
    });
  }
}

function addMdxPages(result: SourceResult, docsDirs: string[], csfFiles: CsfFile[]): void {
  const componentsByFile = new Map(csfFiles.map((csf) => [csf.file.replace(STORIES_FILE, '.stories'), csf.componentName]));
  for (const folder of docsDirs) {
    for (const path of walkFiles(folder, { match: (name) => name.endsWith('.mdx'), maxFiles: 500 })) {
      const text = readTextFile(path);
      if (!text) continue;
      const mdx = readMdxPage(path, text);
      const componentName = mdx.storiesFile ? componentsByFile.get(mdx.storiesFile) : undefined;
      result.pages.push({ ...mdx.page, itemName: componentName });
    }
  }
}
