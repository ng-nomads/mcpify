/**
 * Reads the command line. The first word is the command; no command means `serve`.
 */
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { readEnvOptions, type EnvOptions } from './env/read-env-options.js';

/** The commands of the CLI. */
export const COMMANDS = ['serve', 'init', 'build', 'inspect', 'config', 'help', 'version'] as const;
export type CommandName = (typeof COMMANDS)[number];

/** The parsed command line. */
export interface CliOptions {
  command: CommandName;
  packages: string[];
  root: string;
  docs: string[];
  dist?: string;
  out?: string;
  project?: string;
  editor: 'claude' | 'cursor' | 'vscode' | 'all';
  isJson: boolean;
  isDryRun: boolean;
  /** Show items of internal entry points (private, testing) in list and search tools. */
  isIncludeInternal: boolean;
}

/** The flags of every command. */
const CLI_FLAGS = {
  package: { type: 'string', short: 'p', multiple: true },
  root: { type: 'string' },
  docs: { type: 'string', multiple: true },
  dist: { type: 'string' },
  out: { type: 'string' },
  project: { type: 'string' },
  editor: { type: 'string' },
  json: { type: 'boolean' },
  'dry-run': { type: 'boolean' },
  'include-internal': { type: 'boolean' },
  help: { type: 'boolean', short: 'h' },
  version: { type: 'boolean', short: 'v' },
} as const;

/** The commands that also read settings from environment variables. */
const ENV_COMMANDS: readonly CommandName[] = ['serve', 'inspect'];
const NO_ENV_OPTIONS: EnvOptions = { packages: [], docs: [] };

/** Parses the arguments (without `node` and the script path). A flag wins over an environment variable. */
export function readCliOptions(args: string[], env: NodeJS.ProcessEnv = process.env): CliOptions {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    strict: true,
    options: CLI_FLAGS,
  });
  const first = positionals[0] ?? 'serve';
  if (!(COMMANDS as readonly string[]).includes(first)) throw new Error(`Unknown command "${first}". Run "mcpify help".`);
  if (positionals.length > 1) throw new Error(`Unexpected argument "${positionals[1]}".`);
  const editor = values.editor ?? 'all';
  if (!['claude', 'cursor', 'vscode', 'all'].includes(editor)) throw new Error(`Unknown editor "${editor}". Use claude, cursor or vscode.`);
  let command = first as CommandName;
  if (values.help) command = 'help';
  if (values.version) command = 'version';
  const fromEnv = ENV_COMMANDS.includes(command) ? readEnvOptions(env) : NO_ENV_OPTIONS;
  const isLibraryGiven = values.package !== undefined || values.dist !== undefined;
  return {
    command,
    packages: values.package ?? (isLibraryGiven ? [] : fromEnv.packages),
    root: values.root ?? fromEnv.root ?? process.cwd(),
    docs: values.docs ?? fromEnv.docs,
    dist: values.dist,
    out: values.out,
    project: values.project,
    editor: editor as CliOptions['editor'],
    isJson: values.json ?? false,
    isDryRun: values['dry-run'] ?? false,
    isIncludeInternal: values['include-internal'] ?? false,
  };
}

/** Returns the version of mcpify from its own package.json. */
export function readMcpifyVersion(): string {
  try {
    const text = readFileSync(new URL('../../package.json', import.meta.url), 'utf8');
    return (JSON.parse(text) as { version?: string }).version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}

/** The help text. */
export const HELP_TEXT = `mcpify: an MCP server for any Angular library.

Usage:
  mcpify [--package <name>]... [--root <dir>] [--docs <package>=<dir>]... [--include-internal]
      Serve the libraries over stdio (MCP). Default command.
  mcpify inspect (--package <name> | --dist <dir>)... [--docs <package>=<dir>]... [--json]
      Print what each source found.
  mcpify build [--dist <dir>] [--docs <dir>]... [--out <file>]
      Write the data file (mcp/library.json) into a built library package.
  mcpify init [--project <dir>] [--dry-run]
      Set up a library repo so its package ships the data file.
  mcpify config --package <name> [--docs <package>=<dir>]... [--editor claude|cursor|vscode]
      Print the editor config for the MCP server.

Options:
  -p, --package <name>  Installed package to read. Repeat for more than one.
  --root <dir>          Folder to search node_modules from (default: current folder).
  --docs <package>=<dir>  Folder with Storybook, Compodoc, neo-docs data, stories or MDX for one
                        library. Repeatable. The short form --docs <dir> works with one library only.
  --dist <dir>          A built package folder (with package.json) instead of --package.
  --include-internal    serve: also list items of private and testing entry points.
  --json                inspect: print the full model as JSON.
  -h, --help            Show this help.
  -v, --version         Show the version.

Environment (serve and inspect only). A flag wins over a variable.
  MCPIFY_PACKAGE        Package names. Use commas or spaces between names.
                        Not used if you give --package or --dist.
  MCPIFY_ROOT           Same as --root.
  MCPIFY_DOCS           <package>=<dir> items with commas between them. Same as --docs.

mcpify reads files only. It never runs library code and makes no network calls.`;
