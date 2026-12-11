/**
 * Finds the `ng-content` slots in a component template.
 */

/** Returns the `select` value of each `<ng-content>` in the template. `*` is the default slot. */
export function readTemplateSlots(template: string): string[] {
  const selectors: string[] = [];
  for (const match of template.matchAll(/<ng-content\b([^>]*)>/gi)) {
    const attributes = match[1] ?? '';
    const select = /\bselect\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attributes);
    const selector = (select?.[1] ?? select?.[2] ?? '*').trim() || '*';
    if (!selectors.includes(selector)) selectors.push(selector);
  }
  return selectors;
}
