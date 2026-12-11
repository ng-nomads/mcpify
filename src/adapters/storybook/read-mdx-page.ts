/**
 * Reads a Storybook MDX docs file as plain markdown text.
 * JSX blocks and imports are removed. `<Meta of={Stories} />` links the page
 * to the component of that stories file.
 */
import { basename, dirname, resolve } from 'node:path';
import type { PartialPage } from '../../model/source-result.js';
import { cleanText, toSlug, truncateText } from '../../shared/text/clean-text.js';

const MAX_PAGE_LENGTH = 100_000;

/** The page and the stories file that `<Meta of>` names. */
export interface MdxPage {
  page: PartialPage;
  /** The absolute path of the stories file in `<Meta of={...} />`, without extension. */
  storiesFile?: string;
}

/** Reads one MDX file. */
export function readMdxPage(file: string, text: string): MdxPage {
  const imports = readImports(text, dirname(file));
  const metaTitle = /<Meta\b[^>]*\btitle\s*=\s*["']([^"']+)["']/.exec(text)?.[1];
  const metaOf = /<Meta\b[^>]*\bof\s*=\s*\{\s*([A-Za-z_$][\w$]*)\s*\}/.exec(text)?.[1];
  const body = toMarkdown(text);
  const heading = /^#\s+(.+)$/m.exec(body)?.[1]?.trim();
  const title = metaTitle ?? heading ?? basename(file).replace(/\.mdx$/, '');
  return {
    page: {
      id: `mdx-${toSlug(metaTitle ?? basename(file, '.mdx'))}`,
      title,
      text: truncateText(body, MAX_PAGE_LENGTH, '\n\n[page cut at 100 KB]'),
      file: basename(file),
      source: 'storybook',
      itemHint: metaTitle,
    },
    storiesFile: metaOf ? imports.get(metaOf) : undefined,
  };
}

function readImports(text: string, folder: string): Map<string, string> {
  const imports = new Map<string, string>();
  const pattern = /^import\s+(?:\*\s+as\s+)?([A-Za-z_$][\w$]*)\s+from\s+["'](\.[^"']+)["']/gm;
  for (const match of text.matchAll(pattern)) {
    imports.set(match[1]!, resolve(folder, match[2]!).replace(/\.(ts|js|mjs|tsx)$/, ''));
  }
  return imports;
}

function toMarkdown(text: string): string {
  const lines: string[] = [];
  let inJsxBlock = false;
  let inCodeFence = false;
  for (const line of text.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) inCodeFence = !inCodeFence;
    if (inCodeFence || /^\s*```/.test(line)) {
      lines.push(line);
      continue;
    }
    if (/^\s*(import|export)\s/.test(line)) continue;
    if (inJsxBlock) {
      if (/\/>\s*$|^\s*<\/[A-Z]/.test(line)) inJsxBlock = false;
      continue;
    }
    if (/^\s*<[A-Z][\w.]*/.test(line)) {
      inJsxBlock = !/\/>\s*$|<\/[A-Z][\w.]*>\s*$/.test(line);
      continue;
    }
    lines.push(line.replace(/<\/?[A-Z][\w.]*[^>]*>/g, ''));
  }
  return cleanText(lines.join('\n'));
}
