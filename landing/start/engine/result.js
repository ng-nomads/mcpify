/**
 * The result screen from paths.json: the first path whose `when` matches the answers gives the groups.
 * A group is { heading, intro?, blocks }. A block is { title, label?, code?, note? }.
 */
import { matches } from './conditions.js';
import { LISTS } from './derived.js';
import { agentBlockSpecs } from './items.js';
import { fill, makeScope, withExtra } from './template.js';
import { commandText } from './words.js';

/** The id and the path that match the answers, or undefined. */
export function findPath(data, answers) {
  return Object.entries(data.paths.paths).find(([, path]) => matches(path.when, answers));
}

/** The groups of the result for these answers. */
export function resultGroups(data, answers) {
  const found = findPath(data, answers);
  if (!found) throw new Error(`No path in paths.json matches ${JSON.stringify(answers)}`);
  const scope = makeScope(data, answers);
  return found[1].groups.filter((group) => matches(group.when, answers)).map((group) => buildGroup(group, scope));
}

function buildGroup(group, scope) {
  const result = { heading: fill(group.heading, scope) };
  if (group.intro) result.intro = fill(group.intro, scope);
  result.blocks = group.blocks.flatMap((spec) => buildBlocks(spec, scope));
  return result;
}

/** A block spec gives no block (its `when` does not match), one block, or more (an insert). */
function buildBlocks(spec, scope) {
  if (!matches(spec.when, scope.answers)) return [];
  if (spec.insert) return insertBlocks(spec, scope);
  return [buildBlock(spec, scope)];
}

/** "agentBlock" gives the blocks of one slot of each chosen agent; another name gives a shared block of paths.json "blocks". */
function insertBlocks({ insert, when, ...values }, scope) {
  const filled = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, fill(value, scope)]));
  const inner = withExtra(scope, filled);
  if (insert === 'agentBlock') return agentBlockSpecs(inner, filled.slot).flatMap((spec) => buildBlocks(spec, inner));
  return buildBlocks(scope.data.paths.blocks[insert], inner);
}

function buildBlock(spec, scope) {
  const block = { title: fill(spec.title, scope) };
  if (spec.label) block.label = fill(spec.label, scope);
  const code = blockCode(spec, scope);
  if (code !== undefined) block.code = code;
  if (spec.note) block.note = fill(spec.note, scope);
  return block;
}

/** The code of a block: a command (word list), or a template, once or once per item of a list. */
function blockCode(spec, scope) {
  if (spec.command) return commandText(spec.command, scope);
  if (spec.code === undefined) return undefined;
  if (spec.forEach) return codePerItem(spec, scope);
  return fill(spec.code, scope);
}

/**
 * The code once per item of the list `forEach` (see LISTS in derived.js), joined by `join` (default: a line break).
 * With `wrap`, the joined text goes in its {items}, for example the entries of one JSON object.
 */
function codePerItem(spec, scope) {
  const items = LISTS[spec.forEach](scope).map((item) => fill(spec.code, withExtra(scope, item)));
  const joined = items.join(spec.join ?? '\n');
  return spec.wrap ? fill(spec.wrap, withExtra(scope, { items: joined })) : joined;
}
