/** Loads the flow engine and data, and lists every path through the questions (from the data, not a hand list). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export type Answers = Record<string, any>;

/** One way through the questions: the answers and the ids of the steps that showed. */
export interface FlowCase {
  answers: Answers;
  shown: string[];
}

export const START = fileURLToPath(new URL('../../../landing/start/', import.meta.url));
export const DATA = join(START, 'data');

/** Reads one data file. */
export const readData = (file: string): any => JSON.parse(readFileSync(join(DATA, file), 'utf8'));

/** Imports one engine module of the page (plain JavaScript, so it has no types here). */
export async function loadModule(name: string): Promise<any> {
  return import(pathToFileURL(join(START, 'engine', name)).href);
}

/**
 * Every path: each option of a choice, each set of ticked items of a pick step (empty too when the step is
 * optional), and for text boxes the default value plus the "example" of the box.
 */
export function allCases(engine: any, data: any): FlowCase[] {
  const cases: FlowCase[] = [];
  const walk = (answers: Answers, answered: string[]): void => {
    const visible = engine.visibleSteps(data, answers);
    const step = visible.find((item: any) => !answered.includes(item.id));
    if (!step) {
      cases.push({ answers, shown: visible.map((item: any) => item.id) });
      return;
    }
    for (const values of stepAnswers(engine, data, step, answers)) walk({ ...answers, ...values }, [...answered, step.id]);
  };
  walk({}, []);
  return cases;
}

function stepAnswers(engine: any, data: any, step: any, answers: Answers): Answers[] {
  if (step.kind === 'choice') return step.options.map((option: any) => ({ [step.id]: option.value }));
  if (step.kind === 'pick') return subsets(data[step.from].map((item: any) => item.id), step.optional).map((ids) => ({ [step.id]: ids }));
  return combinations(step.fields.map((field: any) => fieldValues(engine, data, field, answers)));
}

/** The values to try for one text box: the default value, and the example when the field has one. */
export function fieldValues(engine: any, data: any, field: any, answers: Answers): Answers[] {
  const value = engine.fill(field.value ?? '', engine.makeScope(data, answers));
  const values = field.example !== undefined ? [value, field.example] : [value];
  return [...new Set(values)].map((item) => ({ [field.key]: item }));
}

/** All subsets, each in the order of the list. The empty subset only when `withEmpty`. */
function subsets(ids: string[], withEmpty = false): string[][] {
  const result: string[][] = [];
  for (let mask = withEmpty ? 0 : 1; mask < 2 ** ids.length; mask++) result.push(ids.filter((_, index) => mask & (1 << index)));
  return result;
}

/** Each way to take one item of each list, merged. */
function combinations(lists: Answers[][]): Answers[] {
  return lists.reduce<Answers[]>((all, list) => all.flatMap((done) => list.map((item) => ({ ...done, ...item }))), [{}]);
}
