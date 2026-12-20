/**
 * A small local full-text search. No index file and no dependency: the
 * libraries are small, so each query scores every record.
 * Score: every query word found in the title counts 5, in the body 1 per hit
 * (at most 5), and each different word found adds 10.
 */
import type { LibraryModel } from '../../model/library-model.js';
import { readItemId } from '../../model/item-id.js';
import { cleanText } from '../../shared/text/clean-text.js';

/** One searchable record. */
export interface SearchRecord {
  library: string;
  /** `item`, `page` or `example`. */
  type: 'item' | 'page' | 'example';
  /** The id to use with get_component, get_docs or get_examples. */
  id: string;
  title: string;
  body: string;
}

/** One hit. */
export interface SearchHit {
  record: SearchRecord;
  score: number;
  snippet: string;
}

const MAX_SECTION_LENGTH = 4000;

/** Makes the records of one library: items, page sections and examples. */
export function buildSearchRecords(model: LibraryModel, types: Array<SearchRecord['type']>): SearchRecord[] {
  const records: SearchRecord[] = [];
  if (types.includes('item')) {
    for (const apiItem of model.items) {
      const members = [...apiItem.inputs, ...apiItem.outputs].map((member) => `${member.name} ${member.description ?? ''}`);
      const body = [apiItem.selector, apiItem.pipeName, apiItem.description, ...members].filter(Boolean).join('\n');
      records.push({ library: model.name, type: 'item', id: readItemId(model, apiItem), title: `${apiItem.name} ${apiItem.selector ?? ''}`.trim(), body });
    }
  }
  if (types.includes('page')) {
    for (const page of model.pages) {
      for (const section of splitSections(page.text)) {
        records.push({ library: model.name, type: 'page', id: page.id, title: `${page.title}${section.heading ? ` / ${section.heading}` : ''}`, body: section.text });
      }
    }
  }
  if (types.includes('example')) {
    for (const example of model.examples) {
      const body = [example.description, example.html, example.ts].filter(Boolean).join('\n');
      records.push({ library: model.name, type: 'example', id: example.itemName ?? example.id, title: example.title, body });
    }
  }
  return records;
}

/** Scores the records and returns the best hits. */
export function searchRecords(records: SearchRecord[], query: string, limit: number): SearchHit[] {
  const words = toWords(query);
  if (words.length === 0) return [];
  const hits: SearchHit[] = [];
  for (const record of records) {
    const title = record.title.toLowerCase();
    const body = record.body.toLowerCase();
    let score = 0;
    let matched = 0;
    for (const word of words) {
      const inTitle = title.includes(word) ? 5 : 0;
      const inBody = Math.min(countOccurrences(body, word), 5);
      if (inTitle + inBody > 0) matched += 1;
      score += inTitle + inBody;
    }
    if (matched === 0) continue;
    hits.push({ record, score: score + matched * 10, snippet: makeSnippet(record.body, words) });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

function splitSections(text: string): Array<{ heading?: string; text: string }> {
  const sections: Array<{ heading?: string; text: string }> = [];
  let heading: string | undefined;
  let lines: string[] = [];
  const flush = () => {
    const body = lines.join('\n').trim();
    if (body) sections.push({ heading, text: body.slice(0, MAX_SECTION_LENGTH) });
  };
  for (const line of text.split('\n')) {
    const match = /^#{1,3}\s+(.+)$/.exec(line);
    if (match) {
      flush();
      heading = match[1]!.trim();
      lines = [];
      continue;
    }
    lines.push(line);
  }
  flush();
  return sections;
}

function toWords(query: string): string[] {
  return [...new Set(query.toLowerCase().split(/[^a-z0-9\-_]+/).filter((word) => word.length >= 2))].slice(0, 12);
}

function countOccurrences(text: string, word: string): number {
  let count = 0;
  for (let index = text.indexOf(word); index >= 0; index = text.indexOf(word, index + word.length)) count += 1;
  return count;
}

function makeSnippet(body: string, words: string[]): string {
  const lower = body.toLowerCase();
  const positions = words.map((word) => lower.indexOf(word)).filter((position) => position >= 0);
  const start = Math.max(0, (positions.length > 0 ? Math.min(...positions) : 0) - 80);
  const snippet = cleanText(body.slice(start, start + 240)).replace(/\s+/g, ' ');
  return `${start > 0 ? '…' : ''}${snippet}${start + 240 < body.length ? '…' : ''}`;
}
