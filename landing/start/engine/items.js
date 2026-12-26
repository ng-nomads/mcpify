/**
 * The item lists of the data (agents.json, companions.json): the chosen items, the agent notes and
 * the agent blocks. A "pick" step stores the chosen ids under its id, for example answers.agents.
 */

/** The data lists: each is a data file with one array of the same name. */
export const ITEM_LISTS = ['agents', 'companions'];

/** The chosen items of one list, in the order of the data file. `answerKey` defaults to the list name. */
export function chosenItems({ data, answers }, list, answerKey = list) {
  const chosen = answers[answerKey] ?? [];
  return (data[list] ?? []).filter((item) => chosen.includes(item.id));
}

/** The chosen agents, in the order of agents.json. */
export const chosenAgents = (scope) => chosenItems(scope, 'agents');

/** The names of the chosen items of one list, as "a", "a and b" or "a, b and c". */
export function joinNames(names) {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** The notes of the chosen agents for one slot, each with a space before it. Empty when no agent has one. */
export function agentNotes(scope, slot) {
  return chosenAgents(scope)
    .filter((agent) => agent.notes?.[slot])
    .map((agent) => ` ${agent.notes[slot]}`)
    .join('');
}

/**
 * The block specs of one slot of agents.json "blocks", for each chosen agent, in agent order.
 * A slot holds one block or a list. A block without a title gets the agent name.
 */
export function agentBlockSpecs(scope, slot) {
  return chosenAgents(scope).flatMap((agent) =>
    [].concat(agent.blocks?.[slot] ?? []).map((spec) => ({ title: agent.name, ...spec })),
  );
}
