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

/** Returns the `npx` arguments that start the server. */
export function toServerArguments(packageNames: string[], mcpifyVersion: string): string[] {
  return ['-y', `@ng-nomads/mcpify@${mcpifyVersion}`, ...packageNames.flatMap((name) => ['--package', name])];
}

/** Writes the config text for one editor or for all. */
export function writeEditorConfig(packageNames: string[], editor: EditorName | 'all', mcpifyVersion: string): string {
  const editors: EditorName[] = editor === 'all' ? ['claude', 'cursor', 'vscode'] : [editor];
  return editors.map((name) => writeOneEditor(name, packageNames, mcpifyVersion)).join('\n\n');
}

function writeOneEditor(editor: EditorName, packageNames: string[], mcpifyVersion: string): string {
  const name = toServerName(packageNames);
  const args = toServerArguments(packageNames, mcpifyVersion);
  const server = { command: 'npx', args };
  if (editor === 'claude') {
    const json = JSON.stringify({ mcpServers: { [name]: server } }, null, 2);
    return [
      '# Claude Code: run in the app folder (writes .mcp.json, shared with the team)',
      `claude mcp add --scope project ${name} -- npx ${args.join(' ')}`,
      '',
      '# or put this in .mcp.json',
      json,
    ].join('\n');
  }
  if (editor === 'cursor') {
    return ['# Cursor: .cursor/mcp.json', JSON.stringify({ mcpServers: { [name]: server } }, null, 2)].join('\n');
  }
  return ['# VS Code (Copilot): .vscode/mcp.json', JSON.stringify({ servers: { [name]: { type: 'stdio', ...server } } }, null, 2)].join('\n');
}
