/** The flow engine: the one entry for the page and the test. It reads only the data files. */
import { checkValue } from './checks.js';
import { matches } from './conditions.js';
import { LISTS } from './derived.js';
import { ITEM_LISTS } from './items.js';
import { makeScope, textOf } from './template.js';

export { resultGroups, findPath } from './result.js';
export { nextSteps } from './next.js';
export { fill, makeScope, textOf } from './template.js';

/** The data file names, in the folder data/. An item list file (see ITEM_LISTS) holds one array of its name. */
export const DATA_FILES = ['questions.json', 'paths.json', ...ITEM_LISTS.map((list) => `${list}.json`)];

/**
 * Loads the data. `readJson(fileName)` gives the parsed file (a promise or a value):
 * the page uses fetch, the test reads the file.
 */
export async function loadFlowData(readJson) {
  const [questions, paths, ...lists] = await Promise.all(DATA_FILES.map((file) => readJson(file)));
  const items = Object.fromEntries(ITEM_LISTS.map((list, index) => [list, lists[index][list]]));
  return { questions, paths, ...items };
}

/** The steps that apply to these answers, in order. */
export const visibleSteps = (data, answers) => data.questions.steps.filter((step) => matches(step.when, answers));

/** A text of a step (question, help, hint, summary) for these answers. */
export const stepText = (data, answers, spec, defaultKey) => textOf(spec, makeScope(data, answers), defaultKey);

/** Checks one field value. Gives true, or the error text. */
export const checkField = (data, field, value, answers) => checkValue(field, value, answers, data.questions.requiredError);

/** The items of a "forEach" list (see LISTS in derived.js) for these answers. */
export const listItems = (data, answers, list) => LISTS[list](makeScope(data, answers));
