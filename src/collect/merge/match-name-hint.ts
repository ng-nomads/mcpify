/**
 * Matches a hint (a Storybook title such as `Components/Button Group`, or a
 * selector) to an item name. The rule: compare the words without case,
 * spaces, the class suffix and the selector prefix.
 */

/** The fields of an item that the rule compares. */
export interface HintTarget {
  name: string;
  kind?: string;
  selector?: string;
}

const CLASS_SUFFIX = /(Component|Directive|Pipe|Service|Module)$/;

/** Returns the name of the item that the hint names, or undefined. */
export function matchNameHint(hint: string, targets: HintTarget[]): string | undefined {
  const lastPart = hint.split('/').pop() ?? hint;
  const wanted = normalize(lastPart);
  if (!wanted) return undefined;
  const ordered = [...targets].sort((a, b) => rankKind(a.kind) - rankKind(b.kind));
  for (const target of ordered) {
    if (readKeys(target).includes(wanted)) return target.name;
  }
  return undefined;
}

/** Returns the keys that a hint can match for one item. */
export function readKeys(target: HintTarget): string[] {
  const keys = [normalize(target.name), normalize(target.name.replace(CLASS_SUFFIX, ''))];
  for (const selector of (target.selector ?? '').split(',')) {
    const bare = selector.replace(/[[\]]/g, '').trim();
    if (!bare) continue;
    keys.push(normalize(bare));
    const withoutPrefix = bare.includes('-') ? bare.slice(bare.indexOf('-') + 1) : bare.replace(/^[a-z]+(?=[A-Z])/, '');
    keys.push(normalize(withoutPrefix));
  }
  return [...new Set(keys.filter(Boolean))];
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function rankKind(kind: string | undefined): number {
  if (kind === 'component') return 0;
  if (kind === 'directive') return 1;
  return 2;
}
