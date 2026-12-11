/**
 * Writes the editor config that starts mcpify for an app: Claude Code,
 * Cursor and VS Code. The command pins the mcpify version.
 */

/** The editors that mcpify writes a config for. */
export type EditorName = 'claude' | 'cursor' | 'vscode';

/** Returns the server name for the config, for example `acme-ui` for `@acme/ui`. */
export function toServerName(packageNames: string[]): string {
  if (packageNames.length !== 1) return 'angular-libraries';
  return packageNames[0]!.replace(/^@/, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
}

/** Returns the `npx` arguments that start the server. `docsArguments` are `--docs <package>=<dir>` pairs. */
export function toServerArguments(packageNames: string[], mcpifyVersion: string, docsArguments: string[] = []): string[] {
  return ['-y', `@ng-nomads/mcpify@${mcpifyVersion}`, ...packageNames.flatMap((name) => ['--package', name]), ...docsArguments];
}

/** Writes the config text for one editor or for all. */
export function writeEditorConfig(
  packageNames: string[],
  editor: EditorName | 'all',
  mcpifyVersion: string,
  docsArguments: string[] = [],
): string {
  const editors: EditorName[] = editor === 'all' ? ['claude', 'cursor', 'vscode'] : [editor];
  const args = toServerArguments(packageNames, mcpifyVersion, docsArguments);
  return editors.map((name) => writeOneEditor(name, toServerName(packageNames), args)).join('\n\n');
}

function writeOneEditor(editor: EditorName, name: string, args: string[]): string {
  const server = { command: 'npx', args };
  if (editor === 'claude') {
    return [
      '# Claude Code: run in the app folder (writes .mcp.json, shared with the team)',
      `claude mcp add --scope project ${name} -- npx ${args.map(quoteForShell).join(' ')}`,
      '',
      '# or put this in .mcp.json at the app root',
      JSON.stringify({ mcpServers: { [name]: server } }, null, 2),
    ].join('\n');
  }
  if (editor === 'cursor') {
    return ['# Cursor: .cursor/mcp.json', JSON.stringify({ mcpServers: { [name]: server } }, null, 2)].join('\n');
  }
  return [
    '# VS Code (Copilot): .mcp.json at the workspace root',
    JSON.stringify({ mcpServers: { [name]: { type: 'stdio', ...server, tools: ['*'] } } }, null, 2),
    '',
    '# Older VS Code setups (.vscode/mcp.json, deprecated by VS Code) use "servers":',
    JSON.stringify({ servers: { [name]: { type: 'stdio', ...server } } }, null, 2),
  ].join('\n');
}

function quoteForShell(argument: string): string {
  return /^[\w@./:=-]+$/.test(argument) ? argument : `'${argument.replace(/'/g, "'\\''")}'`;
}
