/**
 * Tests of the data files of the "Find your commands" page (landing/start/data): the schemas, the template
 * names, and the links between the files (inserts, slots, lists, word sets, pick lists).
 */
import { describe, expect, test } from 'vitest';
import { allCases, DATA, loadModule, readData } from './support/flow-cases.js';
import { schemaErrors } from './support/schema-check.js';

const engine = await loadModule('index.js');
const { DERIVED, LISTS } = await loadModule('derived.js');
const { FILTERS } = await loadModule('template.js');
const data = await engine.loadFlowData(readData);
const cases = allCases(engine, data);
const FILES: string[] = engine.DATA_FILES;
const PLACEHOLDER = /\{([A-Za-z][\w.]*)(?:\|(\w+))?\}/g;

/** All texts in a JSON value. */
const textsOf = (value: unknown): string[] =>
  typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(textsOf) : [];

/** All block specs: the blocks of the paths, and the blocks of each agent slot. */
const pathBlocks = (): any[] => Object.values<any>(data.paths.paths).flatMap((path) => path.groups.flatMap((group: any) => group.blocks));
const agentBlocks = (): any[] => data.agents.flatMap((agent: any) => Object.values(agent.blocks).flat());
const inserts = (): any[] => pathBlocks().filter((block) => block.insert);

/** The values of the "forEach" list items, such as serverName, for some answers of each path. */
function listItemNames(): string[] {
  return cases.flatMap((item) => Object.keys(LISTS).flatMap((list) => engine.listItems(data, item.answers, list).flatMap(Object.keys)));
}

/** The names that a template can use. */
function knownNames(): Set<string> {
  const steps = data.questions.steps;
  return new Set([
    ...steps.filter((step: any) => step.kind !== 'fields').map((step: any) => step.id),
    ...steps.flatMap((step: any) => (step.fields ?? []).map((field: any) => field.key)),
    ...Object.keys(DERIVED), ...Object.keys(data.paths.vars ?? {}),
    ...Object.keys(data.paths.wordSets ?? {}).map((name) => `words.${name}`),
    ...inserts().flatMap((insert) => Object.keys(insert)), ...listItemNames(), 'items',
  ]);
}

describe('flow page data', () => {
  test.each(FILES)('%s matches its schema', (file) => {
    const schema = file.replace('.json', '.schema.json');
    expect(readData(file).$schema).toBe(`./${schema}`);
    expect(schemaErrors(DATA, schema, readData(file))).toEqual([]);
  });

  test('each template uses only known names and filters, and each agent note slot is used', () => {
    const known = knownNames();
    const texts = FILES.flatMap((file) => textsOf(readData(file)));
    const used = texts.flatMap((text) => [...text.matchAll(PLACEHOLDER)]);
    expect(used.map((match) => match[1]).filter((name) => !known.has(name!) && !/^notes\.\w+$/.test(name!))).toEqual([]);
    expect(used.map((match) => match[2]).filter((filter) => filter && !(filter in FILTERS))).toEqual([]);
    const slots = data.agents.flatMap((agent: any) => Object.keys(agent.notes ?? {}));
    expect(slots.filter((slot: string) => !texts.some((text) => text.includes(`{notes.${slot}}`)))).toEqual([]);
  });

  test('each insert, agent slot, forEach list, word set and pick list exists', () => {
    for (const insert of inserts()) {
      if (insert.insert !== 'agentBlock') expect(Object.keys(data.paths.blocks ?? {})).toContain(insert.insert);
      else for (const agent of data.agents) expect(Object.keys(agent.blocks), agent.id).toContain(insert.slot);
    }
    for (const block of [...pathBlocks(), ...agentBlocks()].filter((spec) => spec.forEach)) expect(Object.keys(LISTS)).toContain(block.forEach);
    for (const [, name] of JSON.stringify(data.paths).matchAll(/"use":\s*"(\w+)"/g)) expect(Object.keys(data.paths.wordSets)).toContain(name);
    for (const step of data.questions.steps.filter((item: any) => item.kind === 'pick')) expect(Array.isArray(data[step.from])).toBe(true);
  });

  test('ids are unique in each item list, and companion server names differ from the mcpify names', () => {
    for (const list of ['agents', 'companions']) {
      const ids = data[list].map((item: any) => item.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
    const names = data.companions.map((item: any) => item.serverName);
    expect(new Set(names).size).toBe(names.length);
    expect(names).not.toContain('angular-libraries');
  });

  test('every path of paths.json is reached by some answers', () => {
    const reached = new Set(cases.map((item) => engine.findPath(data, item.answers)?.[0]));
    expect(Object.keys(data.paths.paths).filter((id) => !reached.has(id))).toEqual([]);
  });
});
