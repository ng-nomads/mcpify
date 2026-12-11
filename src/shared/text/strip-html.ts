/**
 * Turns HTML (from Compodoc, neo-docs or Storybook) into plain text.
 * The output has no tags, so a link or a script in library docs cannot reach the assistant as HTML.
 */
import { cleanText } from './clean-text.js';

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  mdash: '—',
  ndash: '–',
  hellip: '…',
};

/** Returns the plain text of an HTML fragment. Code blocks keep their lines. */
export function stripHtml(html: string): string {
  const text = html
    .replace(/<(script|style|template)[\s\S]*?<\/\1>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<pre[^>]*>/gi, '\n```\n')
    .replace(/<\/pre>/gi, '\n```\n')
    .replace(/<h([1-6])[^>]*>/gi, (_match, level: string) => `\n\n${'#'.repeat(Number(level))} `)
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|ul|ol|table|tr|blockquote)>/gi, '\n\n')
    .replace(/<\/t[dh]>/gi, ' | ')
    .replace(/<code[^>]*>/gi, '`')
    .replace(/<\/code>/gi, '`')
    .replace(/<[^>]+>/g, '');
  return cleanText(decodeEntities(text).replace(/```\n`([\s\S]*?)`\n```/g, '```\n$1\n```'));
}

/** Returns true when the text looks like HTML. */
export function looksLikeHtml(text: string): boolean {
  return /<\/?[a-z][a-z0-9-]*(\s[^>]*)?>/i.test(text);
}

/** Returns plain text for text that can be HTML or markdown. */
export function toPlainText(text: string | undefined): string | undefined {
  if (!text) return undefined;
  const plain = looksLikeHtml(text) ? stripHtml(text) : cleanText(text);
  return plain.length > 0 ? plain : undefined;
}

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) return safeCharacter(parseInt(entity.slice(2), 16), match);
    if (entity.startsWith('#')) return safeCharacter(parseInt(entity.slice(1), 10), match);
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

function safeCharacter(code: number, fallback: string): string {
  return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : fallback;
}
