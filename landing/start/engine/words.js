/**
 * Command words and shell helpers. A word list (see paths.schema.json "word") gives words with two forms:
 * `text` (the plain value, for a JSON or TOML list) and `shell` (the value as a shell word).
 */
import { matches } from './conditions.js';
import { fill } from './template.js';

/** A shell word: plain when safe, else in single quotes. */
export function quote(value) {
  if (/^[A-Za-z0-9@%+=:,./_-]+$/.test(value)) return value;
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

/** One command from its shell words. A command longer than 80 characters goes on more lines, one flag per line. */
export function command(words) {
  const parts = [];
  for (const word of words) {
    if (word.startsWith('--') || parts.length === 0) parts.push(word);
    else parts[parts.length - 1] += ` ${word}`;
  }
  const line = parts.join(' ');
  return line.length <= 80 ? line : parts.join(' \\\n  ');
}

const plain = (text) => ({ text, shell: text });
const quoted = (text) => ({ text, shell: quote(text) });

/** A flag and its value. A value that starts with "-" is joined with "=", so it is not read as a flag. */
function flagWords(name, value) {
  if (value.startsWith('-')) return [{ text: `${name}=${value}`, shell: `${name}=${quote(value)}` }];
  return [plain(name), quoted(value)];
}

/** "a, b" -> ["a", "b"]. Empty items go. */
export const splitList = (text) => text.split(',').map((item) => item.trim()).filter(Boolean);

function resolveWord(spec, scope) {
  if (typeof spec === 'string') return [plain(fill(spec, scope))];
  if (!matches(spec.when, scope.answers)) return [];
  if (spec.quote !== undefined) return [quoted(fill(spec.quote, scope))];
  if (spec.use) return resolveWords(scope.data.paths.wordSets[spec.use], scope);
  if (spec.list !== undefined) return splitList(fill(spec.list, scope)).flatMap((item) => flagWords(spec.flag, item));
  const value = fill(spec.value, scope);
  return value ? flagWords(spec.flag, value) : [];
}

/** The words of a word list, each as { text, shell }. */
export function resolveWords(specs, scope) {
  return specs.flatMap((spec) => resolveWord(spec, scope));
}

/** The plain values of a word list, for example for an "args" list in a JSON file. */
export const plainWords = (specs, scope) => resolveWords(specs, scope).map((word) => word.text);

/** The command text of a word list. */
export const commandText = (specs, scope) => command(resolveWords(specs, scope).map((word) => word.shell));
