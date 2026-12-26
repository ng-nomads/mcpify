/**
 * Reads the code of a result block: JSON, TOML or terminal lines. It finds the MCP servers in it,
 * so that the test can compare them with the servers that the engine planned.
 */

/** One MCP server entry: its name, command and arguments. */
export interface ServerEntry {
  serverName: string;
  serverCommand: string;
  serverArgs: string[];
}

const TABLE = /^\[\[([A-Za-z0-9_.-]+)\]\]$|^\[([A-Za-z0-9_.-]+)\]$/;
const PAIR = /^([A-Za-z0-9_-]+) = (.+)$/;
const ADD = / mcp add (?:--scope \S+ )?(\S+) -- (\S+)(.*)$/;

/** The kind of code: a JSON document, TOML, or terminal lines. */
export function codeKind(code: string): 'json' | 'toml' | 'shell' {
  if (code.trimStart().startsWith('{')) return 'json';
  return code.trimStart().startsWith('[') ? 'toml' : 'shell';
}

/** A TOML value that the flow writes: a quoted string or a list of quoted strings. Else undefined. */
function tomlValue(text: string): string | string[] | undefined {
  try {
    const value = JSON.parse(text);
    if (typeof value === 'string') return value;
    if (Array.isArray(value) && value.every((item) => typeof item === 'string')) return value;
  } catch {
    return undefined;
  }
  return undefined;
}

/** The problems of a TOML text: each line must be empty, a table header, or key = string / string list. */
export function tomlProblems(code: string): string[] {
  return code.split('\n').filter((line) => {
    if (!line.trim() || TABLE.test(line)) return false;
    const pair = PAIR.exec(line);
    return !pair || tomlValue(pair[2]!) === undefined;
  });
}

/** The servers of a TOML text: a [[mcp_servers]] table with a name key, or an [mcp_servers.<name>] table. */
function tomlServers(code: string): ServerEntry[] {
  const servers: Record<string, any>[] = [];
  for (const line of code.split('\n')) {
    const table = TABLE.exec(line);
    if (table) servers.push(table[2] ? { serverName: table[2].split('.').pop() } : {});
    const pair = PAIR.exec(line);
    if (pair && servers.length) servers[servers.length - 1]![pair[1]!] = tomlValue(pair[2]!);
  }
  return servers.map((server) => ({ serverName: server.serverName ?? server.name, serverCommand: server.command, serverArgs: server.args }));
}

/** The servers of a JSON document with "mcpServers", in key order. */
function jsonServers(code: string): ServerEntry[] {
  const servers = JSON.parse(code).mcpServers as Record<string, { command: string; args: string[] }>;
  return Object.entries(servers).map(([name, server]) => ({ serverName: name, serverCommand: server.command, serverArgs: server.args }));
}

/** A shell word list without quotes ('a b' -> a b). The flow quotes only with single quotes. */
const shellWords = (text: string): string[] => (text.match(/'[^']*'|\S+/g) ?? []).map((word) => word.replace(/^'|'$/g, ''));

/** The servers of terminal lines such as "claude mcp add <name> -- npx -y ...". */
function shellServers(code: string): ServerEntry[] {
  return code.split('\n').flatMap((line) => {
    const match = ADD.exec(line);
    return match ? [{ serverName: match[1]!, serverCommand: match[2]!, serverArgs: shellWords(match[3]!) }] : [];
  });
}

/** The servers in the code of a block. */
export function serversIn(code: string): ServerEntry[] {
  const kind = codeKind(code);
  if (kind === 'json') return jsonServers(code);
  return kind === 'toml' ? tomlServers(code) : shellServers(code);
}
