/**
 * Temp folders for the commands of the flow: an app workspace (from test/fixtures/consumer-app) and a
 * library repo (made here from the answers). Each starts in a new temp folder.
 */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { ACME_PACKAGE, CONSUMER_APP, STORYBOOK_DOCS } from '../../support/fixture-paths.js';
import type { Answers } from './flow-cases.js';

const readJson = (file: string): any => JSON.parse(readFileSync(file, 'utf8'));
const writeJson = (file: string, value: unknown): void => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
};

/**
 * The workspace for app answers: the fixture app at `root` (or at the top), and the Storybook fixture
 * at the top, so that `--docs <package>=./storybook-static` finds it from the workspace folder.
 */
export function makeAppWorkspace(answers: Answers): string {
  const workspace = mkdtempSync(join(tmpdir(), 'mcpify-flow-app-'));
  cpSync(CONSUMER_APP, join(workspace, answers.root ?? ''), { recursive: true });
  cpSync(STORYBOOK_DOCS, workspace, { recursive: true });
  return workspace;
}

/** A library repo for library answers: the root package.json, and the project with ng-package.json and package.json. */
export function makeLibraryRepo(answers: Answers): string {
  const repo = mkdtempSync(join(tmpdir(), 'mcpify-flow-lib-'));
  const project = join(repo, answers.project);
  writeJson(join(repo, 'package.json'), { name: 'acme-workspace', private: true, scripts: { build: 'ng build' } });
  writeJson(join(project, 'ng-package.json'), { dest: relative(project, join(repo, answers.dist)) });
  writeJson(join(project, 'package.json'), { name: answers.pkg, version: '1.2.0' });
  cpSync(join(STORYBOOK_DOCS, 'src'), join(project, 'src'), { recursive: true });
  return repo;
}

/** What `ng build` does for the test: the fixture package in the dist folder, with the name and "mcpify" field of the project. */
export function buildLibrary(repo: string, answers: Answers): void {
  const dist = join(repo, answers.dist);
  cpSync(ACME_PACKAGE, dist, { recursive: true });
  const project = readJson(join(repo, answers.project, 'package.json'));
  writeJson(join(dist, 'package.json'), { ...readJson(join(dist, 'package.json')), name: project.name, mcpify: project.mcpify });
}

/** The parsed package.json of a folder in the repo. */
export const readPackage = (repo: string, folder = ''): any => readJson(join(repo, folder, 'package.json'));
