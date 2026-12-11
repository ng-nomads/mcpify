/**
 * Reads JSDoc text from a declaration in a `.d.ts` file.
 */
import ts from 'typescript';
import { cleanText } from '../text/clean-text.js';

/** The JSDoc parts that mcpify keeps. */
export interface JsDocParts {
  description?: string;
  deprecated?: string;
  defaultValue?: string;
  examples: string[];
}

/** Reads the JSDoc of a node (class, member, function or variable). */
export function readJsDoc(node: ts.Node): JsDocParts {
  const parts: JsDocParts = { examples: [] };
  const descriptions: string[] = [];
  for (const part of ts.getJSDocCommentsAndTags(node)) {
    if (ts.isJSDoc(part)) {
      const text = ts.getTextOfJSDocComment(part.comment);
      if (text) descriptions.push(text);
      for (const tag of part.tags ?? []) readTag(tag, parts);
    }
  }
  const description = cleanText(descriptions.join('\n\n'));
  if (description) parts.description = description;
  return parts;
}

function readTag(tag: ts.JSDocTag, parts: JsDocParts): void {
  const name = tag.tagName.text;
  const text = cleanText(ts.getTextOfJSDocComment(tag.comment) ?? '');
  if (name === 'deprecated') parts.deprecated = text || 'Deprecated.';
  if ((name === 'default' || name === 'defaultValue') && text) parts.defaultValue = stripCodeFence(text);
  if (name === 'example' && text) parts.examples.push(text);
}

function stripCodeFence(text: string): string {
  return text.replace(/^```\w*\n?/, '').replace(/\n?```$/, '').trim();
}
