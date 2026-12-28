/**
 * Walks every path through the questions of the "Quick start" page (landing/start) and checks each
 * result: the texts, the field checks, the blocks, valid JSON and TOML, and the MCP servers in each agent setup.
 */
import { describe, expect, test } from 'vitest';
import { allCases, loadModule, readData } from './support/flow-cases.js';
import { codeKind, serversIn, tomlProblems } from './support/formats.js';

const engine = await loadModule('index.js');
const data = await engine.loadFlowData(readData);
const cases = allCases(engine, data);
const SETUP_SLOT = 'setup';

/** The titles of the setup blocks with server code (in the first group), for these answers (one or more per chosen agent). */
function setupTitles(answers: any): string[] {
  const chosen = data.agents.filter((agent: any) => answers.agents?.includes(agent.id));
  const specs = chosen.flatMap((agent: any) => [].concat(agent.blocks[SETUP_SLOT] ?? []).map((spec: any) => ({ title: agent.name, ...spec })));
  return specs.filter((spec: any) => spec.forEach === 'server').map((spec: any) => engine.fill(spec.title, engine.makeScope(data, answers)));
}

/** Checks the code of one block: JSON parses, TOML is well formed. */
function checkFormat(block: any): void {
  const kind = codeKind(block.code);
  if (kind === 'json') expect(() => JSON.parse(block.code), block.title).not.toThrow();
  if (kind === 'toml') expect(tomlProblems(block.code), block.title).toEqual([]);
}

/** Each step text resolves, and each field value passes its check. */
function checkSteps(answers: any, shown: string[]): void {
  for (const step of data.questions.steps.filter((item: any) => shown.includes(item.id))) {
    expect(engine.stepText(data, answers, step.question, step.id)).toBeTruthy();
    expect(engine.stepText(data, answers, step.summary, step.id)).toBeTruthy();
    for (const field of step.fields ?? []) expect(engine.checkField(data, field, answers[field.key], answers)).toBe(true);
  }
}

const label = (item: any): string => `${item.shown.join(' > ')} ${JSON.stringify(item.answers)}`;

describe('flow page paths', () => {
  test('the walk finds the library path and every app combination', () => {
    expect(cases.some((item) => item.answers.role === 'library')).toBe(true);
    expect(cases.some((item) => item.answers.companions?.length)).toBe(true);
    expect(cases.some((item) => item.answers.companions?.length === 0)).toBe(true);
  });

  test.each(cases.map((item) => [label(item), item]))('%s', (_, item: any) => {
    const { answers, shown } = item;
    checkSteps(answers, shown);
    const groups = engine.resultGroups(data, answers);
    expect(groups.length).toBeGreaterThan(0);
    const blocks = groups.flatMap((group: any) => group.blocks);
    for (const group of groups) expect(group.heading).toBeTruthy();
    for (const block of blocks) {
      expect(block.title && (block.code || block.note)).toBeTruthy();
      expect(`${block.title} ${block.code ?? ''} ${block.note ?? ''}`).not.toMatch(/\{[A-Za-z][\w.]*(\|\w+)?\}|undefined/);
      if (block.code) checkFormat(block);
    }
    const expected = answers.role === 'app' ? engine.listItems(data, answers, 'server') : [];
    const titles = setupTitles(answers);
    const setups = groups[0].blocks.filter((block: any) => titles.includes(block.title));
    expect(setups.length).toBe(titles.length);
    for (const block of setups) expect(serversIn(block.code), block.title).toEqual(expected);
  });
});

describe('flow page "What next"', () => {
  test.each(cases.map((item) => [JSON.stringify(item.answers), item]))('%s has filled next steps', (_, { answers }) => {
    const items = engine.nextSteps(data, answers);
    expect(items.length).toBeGreaterThanOrEqual(3);
    for (const item of items) expect(`${item.title} ${item.text} ${item.href ?? ''}`).not.toMatch(/\{[A-Za-z]/);
    for (const item of items) if (item.href) expect(item.href).toMatch(/^https:\/\//);
  });
});
