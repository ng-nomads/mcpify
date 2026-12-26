/**
 * The product part of the engine (mcpify). Derived values: names that templates can use, computed from
 * the answers and the data. Lists: what a block with "forEach" repeats over.
 * To add a name, add a function and put it in DERIVED (or LISTS).
 */
import { chosenAgents, chosenItems, joinNames } from './items.js';
import { fill } from './template.js';
import { plainWords, splitList } from './words.js';

/** `dist/ui/` -> `dist/ui`. A leading slash stays. */
export const trimFolder = (folder) => folder.replace(/(.)\/+$/, '$1');

/** `projects/ui` -> `ui`: the last part of a folder path. */
export const lastSegment = (folder) => trimFolder(folder).split('/').pop() ?? '';

/** The MCP server name, as `mcpify config` gives it: `@acme/ui` -> `acme-ui`; more than one package -> `angular-libraries`. */
export function toServerName(packageNames) {
  if (packageNames.length !== 1) return 'angular-libraries';
  return packageNames[0].replace(/^@/, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
}

/** The package names of the app answer "packages" ("@acme/ui, @acme/charts"). */
const packageList = ({ answers }) => splitList(answers.packages ?? '');

/** The main server (paths.json "server") as list values: serverName, serverCommand, serverArgs (a list). */
function mainServer(scope) {
  const { name, command, args } = scope.data.paths.server;
  return { serverName: fill(name, scope), serverCommand: fill(command, scope), serverArgs: plainWords(args, scope) };
}

/** A chosen companion server (companions.json) as the same list values. */
const companionServer = (companion) => ({ serverName: companion.serverName, serverCommand: companion.command, serverArgs: companion.args });

/** "Name: notes Source: link": the note of a chosen companion in the result. */
const companionNote = ({ name, notes, link }) => `${name}: ${notes ? `${notes} ` : ''}Source: ${link}`;

/** The servers to set up: the main server, then the chosen companions. */
export const servers = (scope) => [mainServer(scope), ...chosenItems(scope, 'companions').map(companionServer)];

/** The lists for "forEach". Each item is a set of block values for the template. */
export const LISTS = { server: servers };

/** The names that templates can use, each with the function that computes it from a scope. */
export const DERIVED = {
  dist: ({ answers }) => trimFolder(answers.dist ?? ''),
  projectName: ({ answers }) => lastSegment(answers.project ?? ''),
  firstPackage: (scope) => packageList(scope)[0] ?? '',
  server: (scope) => toServerName(packageList(scope)),
  serverNames: (scope) => joinNames(servers(scope).map((server) => server.serverName)),
  agentNames: (scope) => chosenAgents(scope).map((agent) => agent.name).join(', '),
  companionNames: (scope) => chosenItems(scope, 'companions').map((item) => item.name).join(', '),
  companionNotes: (scope) => chosenItems(scope, 'companions').map(companionNote).join(' '),
};
