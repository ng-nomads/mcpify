/**
 * Runs the mcpify commands of the "Find your commands" page with the built CLI. App path: the inspect
 * command, the server arguments of each agent setup (with `inspect`, as serve would start a server), and
 * a compare with `mcpify config`. Library path: init (also with --dry-run), build:mcp, inspect --dist.
 */
import { existsSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { cliWords, MAJOR, readEditorConfig, runCli, withRoot } from './support/cli.js';
import { allCases, loadModule, readData } from './support/flow-cases.js';
import { buildLibrary, makeAppWorkspace, makeLibraryRepo, readPackage } from './support/fixtures.js';

const engine = await loadModule('index.js');
const data = await engine.loadFlowData(readData);
const cases = allCases(engine, data);
/** The agents whose setup `mcpify config` also prints, by agent id. */
const CONFIG_EDITORS: Record<string, string> = { claude: 'claude', cursor: 'cursor', vscode: 'vscode' };

/** One app case per different --package/--root/--docs answer, with all agents and no companions. */
const appCases = [...new Map(cases
  .filter((item) => item.answers.role === 'app' && item.answers.agents.length === data.agents.length && !item.answers.companions.length)
  .map((item) => [JSON.stringify([item.answers.packages, item.answers.root, item.answers.docs]), item.answers])).values()];

const blocksOf = (answers: any): any[] => engine.resultGroups(data, answers).flatMap((group: any) => group.blocks);
const agentName = (id: string): string => data.agents.find((agent: any) => agent.id === id).name;

/** Checks the inspect output: each package is found, and the Storybook folder when --docs is given. */
function expectFound(output: string, answers: any): void {
  for (const name of answers.packages.split(',').map((item: string) => item.trim())) expect(output).toContain(`${name} `);
  if (answers.docs) expect(output).toMatch(/storybook\s+found/);
}

/** Compares the setup of one agent with `mcpify config` for the same packages and docs. */
async function compareWithConfig(answers: any, blocks: any[], id: string, workspace: string): Promise<void> {
  const names: string[] = answers.packages.split(',').map((item: string) => item.trim());
  const packages = names.flatMap((name) => ['--package', name]);
  const docs = answers.docs ? ['--docs', `${names[0]}=${answers.docs}`] : [];
  const config = readEditorConfig(await runCli(['config', ...packages, ...docs, '--editor', CONFIG_EDITORS[id]!], workspace));
  const code = blocks.find((block) => block.title === agentName(id)).code;
  const entry = Object.values<any>(config.json.mcpServers)[0];
  entry.args = withRoot(entry.args, answers.root);
  if (config.line) expect(code.split('\n')[0]).toBe(withRoot(config.line.split(' '), answers.root).join(' '));
  else expect(JSON.parse(code)).toEqual(config.json);
}

describe('flow page commands, app path', () => {
  test('the pin of the flow is the major version of mcpify', () => {
    expect(data.paths.vars.mcpifyPin).toBe(`@ng-nomads/mcpify@${MAJOR}`);
  });

  test.each(appCases.map((answers) => [JSON.stringify(answers), answers]))('%s', async (_, answers: any) => {
    const workspace = makeAppWorkspace(answers);
    try {
      const blocks = blocksOf(answers);
      const inspect = blocks.find((block) => block.code?.includes(' inspect '));
      expectFound(await runCli(cliWords(inspect.code), workspace), answers);
      const serveArgs = engine.listItems(data, answers, 'server')[0].serverArgs.slice(2);
      expectFound(await runCli(['inspect', ...serveArgs], workspace), answers);
      for (const id of Object.keys(CONFIG_EDITORS)) await compareWithConfig(answers, blocks, id, workspace);
    } finally {
      rmSync(workspace, { recursive: true, force: true });
    }
  });
});

/** Runs one line of the library result in the repo. A line that the test does not know fails. */
async function runLibraryLine(line: string, answers: any, repo: string): Promise<void> {
  if (line === 'npm install') return;
  const build = /^ng build (\S+) && npm run build:mcp$/.exec(line);
  const publish = /^cd (\S+) && npm publish$/.exec(line);
  if (build) return runBuild(build[1]!, answers, repo);
  if (publish) return void expect(existsSync(join(repo, publish[1]!, 'mcp/library.json'))).toBe(true);
  const words = cliWords(line);
  if (words[0] === 'init') return runInit(words, answers, repo);
  if (words[0] === 'inspect') return void expect(await runCli(words, repo)).toMatch(/shipped\s+found/);
  throw new Error(`The test does not know this line: ${line}`);
}

/** init --dry-run changes nothing; init writes the data field, the build:mcp script and the dev dependency. */
async function runInit(words: string[], answers: any, repo: string): Promise<void> {
  expect(await runCli([...words, '--dry-run'], repo)).toContain('Would change');
  expect(readPackage(repo, answers.project).mcpify).toBeUndefined();
  await runCli(words, repo);
  expect(readPackage(repo, answers.project).mcpify).toEqual({ data: './mcp/library.json' });
  expect(readPackage(repo).scripts['build:mcp']).toBe(`mcpify build --dist ${answers.dist} --docs .`);
  expect(readPackage(repo).devDependencies['@ng-nomads/mcpify']).toMatch(new RegExp(`^\\^${MAJOR}\\.`));
}

/** "ng build" copies the fixture package to dist; then the build:mcp script runs with the built CLI. */
async function runBuild(projectName: string, answers: any, repo: string): Promise<void> {
  expect(projectName).toBe(basename(answers.project));
  buildLibrary(repo, answers);
  const script: string = readPackage(repo).scripts['build:mcp'];
  expect(script.startsWith('mcpify ')).toBe(true);
  await runCli(script.split(' ').slice(1), repo);
  expect(existsSync(join(repo, answers.dist, 'mcp/library.json'))).toBe(true);
}

describe('flow page commands, library path', () => {
  test.each(cases.filter((item) => item.answers.role === 'library').map((item) => [JSON.stringify(item.answers), item.answers]))(
    '%s', async (_, answers: any) => {
      const repo = makeLibraryRepo(answers);
      try {
        const lines = blocksOf(answers).filter((block) => block.code).flatMap((block) => block.code.replace(/ \\\n\s+/g, ' ').split('\n'));
        for (const line of lines) await runLibraryLine(line, answers, repo);
      } finally {
        rmSync(repo, { recursive: true, force: true });
      }
    });
});
