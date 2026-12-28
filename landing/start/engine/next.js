/**
 * The "What next" list of the result screen, from paths.json "next".
 * An item is { title, text, href?, link?, when? }. The items whose `when` matches the answers show, in order.
 */
import { matches } from './conditions.js';
import { fill, makeScope } from './template.js';

/** The filled "What next" items for these answers. */
export function nextSteps(data, answers) {
  const scope = makeScope(data, answers);
  return (data.paths.next ?? []).filter((item) => matches(item.when, answers)).map((item) => fillItem(item, scope));
}

function fillItem(item, scope) {
  const result = { title: fill(item.title, scope), text: fill(item.text, scope) };
  if (item.href) result.href = fill(item.href, scope);
  if (item.link) result.link = fill(item.link, scope);
  return result;
}
