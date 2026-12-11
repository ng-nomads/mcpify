/**
 * Text clean-up for library text that goes to an AI assistant.
 * Library text is untrusted: it can hold hidden characters or very long runs.
 */

/** Characters that can hide text: control characters, zero-width and bidi marks. */
const HIDDEN_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁠-⁤⁦-⁩﻿]/g;

/** Removes hidden characters and trims space at line ends. */
export function cleanText(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(HIDDEN_CHARACTERS, '')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Cuts `text` to `maxLength` characters and adds a note when it cuts. */
export function truncateText(text: string, maxLength: number, note = '…'): string {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(0, maxLength - note.length)).trimEnd()}${note}`;
}

/** Returns the first sentence (or the first line) of a description, for one-line lists. */
export function summarize(text: string | undefined, maxLength = 140): string {
  if (!text) return '';
  const firstParagraph = cleanText(text).split(/\n\s*\n/)[0] ?? '';
  const oneLine = firstParagraph.replace(/\s+/g, ' ').trim();
  const sentenceEnd = oneLine.search(/[.!?](\s|$)/);
  const sentence = sentenceEnd >= 0 ? oneLine.slice(0, sentenceEnd + 1) : oneLine;
  return truncateText(sentence, maxLength);
}

/** Makes a lowercase id with hyphens, for example `Button / Primary` gives `button-primary`. */
export function toSlug(text: string): string {
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Makes a name for people from an export name: `PrimaryLarge` gives `Primary Large`. */
export function toTitle(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/^./, (first) => first.toUpperCase())
    .trim();
}
