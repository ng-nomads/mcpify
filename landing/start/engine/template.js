/**
 * Templates in the data files. "{pkg}" gives the value of pkg; "{name|filter}" passes the value through a filter.
 * A name can be a value of the block (such as serverName), "notes.<slot>" (the agent notes), "words.<set>"
 * (the plain words of a word set of paths.json), a derived value (see derived.js), a constant of paths.json
 * "vars", or an answer.
 */
import { agentNotes } from './items.js';
import { DERIVED } from './derived.js';
import { plainWords, quote } from './words.js';

const PLACEHOLDER = /\{([A-Za-z][\w.]*)(?:\|(\w+))?\}/g;

/** "a b" -> ["a b"]; a list stays a list. */
const asList = (value) => [].concat(value).map(String);

/**
 * The filters: quote (a shell word), shell (each item as a shell word, with spaces between),
 * json (a JSON string, or for a list a one-line JSON array; also valid TOML).
 */
export const FILTERS = {
  quote: (value) => quote(String(value)),
  shell: (value) => asList(value).map(quote).join(' '),
  json: (value) => (Array.isArray(value) ? `[${value.map((item) => JSON.stringify(String(item))).join(', ')}]` : JSON.stringify(String(value))),
};

/** What a template can read: the data, the answers, and the values of one block. */
export const makeScope = (data, answers, extra = {}) => ({ data, answers, extra });

/** The same scope with more block values. */
export const withExtra = (scope, extra) => ({ ...scope, extra: { ...scope.extra, ...extra } });

/** The value of one name: a text, or a list for "words.<set>" and some block values. A missing answer gives "". */
export function lookup(key, scope) {
  if (key in scope.extra) return scope.extra[key];
  if (key.startsWith('notes.')) return agentNotes(scope, key.slice('notes.'.length));
  if (key.startsWith('words.')) return plainWords(scope.data.paths.wordSets[key.slice('words.'.length)], scope);
  if (Object.hasOwn(DERIVED, key)) return DERIVED[key](scope);
  const constants = scope.data.paths.vars ?? {};
  if (Object.hasOwn(constants, key)) return constants[key];
  return scope.answers[key] ?? '';
}

/** Fills a template. A list of lines becomes one text with a line break between the lines. */
export function fill(template, scope) {
  const text = Array.isArray(template) ? template.join('\n') : template;
  return text.replace(PLACEHOLDER, (_, key, filter) => {
    const value = lookup(key, scope);
    if (filter) return FILTERS[filter](value);
    return Array.isArray(value) ? value.join(' ') : String(value);
  });
}

/**
 * A text of a step, such as a question or a summary. It is a template, or an object:
 * { "template": "{url}" } | { "from": "role", "labels": { value: label } } | { "filled": { key: label } },
 * each with an optional "empty" text for an empty result. `defaultKey` is the answer that "labels" reads.
 */
export function textOf(spec, scope, defaultKey) {
  if (spec === undefined) return undefined;
  if (typeof spec === 'string') return fill(spec, scope);
  return pickText(spec, scope, defaultKey) || fill(spec.empty ?? '', scope);
}

function pickText(spec, scope, defaultKey) {
  if (spec.template !== undefined) return fill(spec.template, scope);
  if (spec.labels) return spec.labels[scope.answers[spec.from ?? defaultKey]] ?? '';
  if (spec.filled) return filledLabels(spec.filled, scope.answers);
  return '';
}

/** The labels of the filled answers, joined by commas. */
function filledLabels(labels, answers) {
  return Object.entries(labels).filter(([key]) => answers[key]).map(([, label]) => label).join(', ');
}
