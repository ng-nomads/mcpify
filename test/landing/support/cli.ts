/**
 * Runs the built CLI (dist/cli/main.js, built by the vitest global setup) and reads the output of
 * `mcpify config`, so that the test can compare it with the flow.
 */
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { MAIN_SCRIPT } from '../../support/fixture-paths.js';

const run = promisify(execFile);

/** The command of the flow that the CLI replaces, for example "npx @ng-nomads/mcpify". */
export const NPX_MCPIFY = 'npx @ng-nomads/mcpify';

/** The major version of mcpify, for the version pin of the flow (@ng-nomads/mcpify@1). */
export const MAJOR = String(JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8')).version).split('.')[0];

/** Runs the CLI with these arguments in `cwd`. Gives stdout; throws with stderr on an error. */
export async function runCli(args: string[], cwd: string): Promise<string> {
  try {
    return (await run(process.execPath, [MAIN_SCRIPT, ...args], { cwd })).stdout;
  } catch (error: any) {
    throw new Error(`mcpify ${args.join(' ')}\n  ${String(error.stderr || error.message).trim()}`);
  }
}

/** The words of a flow command line ("npx @ng-nomads/mcpify inspect \\\n  --package x") after the npx part. */
export function cliWords(code: string): string[] {
  const line = code.replace(/ \\\n\s+/g, ' ');
  if (!line.startsWith(`${NPX_MCPIFY} `)) throw new Error(`Not an mcpify command: ${line}`);
  return line.slice(NPX_MCPIFY.length + 1).split(' ');
}

/** The config of one editor, as `mcpify config` prints it, with the version pin cut to the major version. */
export interface EditorConfig {
  /** Claude Code: the `claude mcp add` line. */
  line?: string;
  /** The first JSON document of the editor. */
  json: any;
}

/** Reads the output of `mcpify config --editor <editor>`. */
export function readEditorConfig(output: string): EditorConfig {
  const text = output.replace(/@ng-nomads\/mcpify@[\d.]+/g, `@ng-nomads/mcpify@${MAJOR}`);
  const line = text.split('\n').find((item) => item.startsWith('claude mcp add '));
  const start = text.indexOf('\n{');
  const end = text.indexOf('\n}', start);
  return { line, json: JSON.parse(text.slice(start + 1, end + 2)) };
}

/** Puts "--root <root>" after the last "--package <name>" of a word list (`mcpify config` has no --root). */
export function withRoot(words: string[], root: string | undefined): string[] {
  if (!root) return words;
  const at = words.lastIndexOf('--package') + 2;
  return [...words.slice(0, at), '--root', root, ...words.slice(at)];
}
