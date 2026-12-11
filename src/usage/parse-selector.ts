/**
 * Reads an Angular selector into the parts that a template needs:
 * the element name, the attributes and the classes.
 * Only the first selector of a list is used (`a[mat-button], button[mat-button]`).
 */

/** The parts of one selector. */
export interface SelectorParts {
  element?: string;
  attributes: Array<{ name: string; value?: string }>;
  classes: string[];
}

/** Parses the first selector of a selector list. */
export function parseSelector(selector: string): SelectorParts {
  const first = splitSelectorList(selector)[0] ?? '';
  const withoutNot = first.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, '');
  const parts: SelectorParts = { attributes: [], classes: [] };
  const element = /^\s*([a-zA-Z][\w-]*)/.exec(withoutNot)?.[1];
  if (element) parts.element = element;
  for (const match of withoutNot.matchAll(/\[\s*([^\]=\s]+)\s*(?:=\s*["']?([^"'\]]*)["']?)?\s*\]/g)) {
    parts.attributes.push({ name: match[1]!, value: match[2] });
  }
  for (const match of withoutNot.matchAll(/\.([a-zA-Z_][\w-]*)/g)) parts.classes.push(match[1]!);
  return parts;
}

/** Splits a selector list at top-level commas. */
export function splitSelectorList(selector: string): string[] {
  const selectors: string[] = [];
  let depth = 0;
  let current = '';
  for (const character of selector) {
    if (character === '(' || character === '[') depth += 1;
    if (character === ')' || character === ']') depth -= 1;
    if (character === ',' && depth === 0) {
      selectors.push(current.trim());
      current = '';
      continue;
    }
    current += character;
  }
  if (current.trim()) selectors.push(current.trim());
  return selectors;
}

/** Writes an element that matches a content slot selector, for example `<div card-title>…</div>`. */
export function writeSlotElement(selector: string, indent: string): string {
  if (selector === '*') return `${indent}Content`;
  const parts = parseSelector(selector);
  const tag = parts.element ?? 'div';
  const attributes = [
    ...parts.attributes.map((attribute) => (attribute.value ? `${attribute.name}="${attribute.value}"` : attribute.name)),
    ...(parts.classes.length > 0 ? [`class="${parts.classes.join(' ')}"`] : []),
  ];
  const opening = [tag, ...attributes].join(' ');
  return `${indent}<${opening}>…</${tag}>`;
}
