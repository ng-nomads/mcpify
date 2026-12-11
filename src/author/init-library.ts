/**
 * Command `init` (author mode). It sets up a library repo so that its
 * published package carries the mcpify data file. It changes two files:
 *
 * - the library `package.json`: `"mcpify": { "data": "./mcp/library.json" }`
 *   (ng-packagr copies this field into the built package);
 * - the root `package.json`: a `build:mcp` script and `@ng-nomads/mcpify` as a
 *   dev dependency. The library runtime dependencies do not change.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { DEFAULT_DATA_FILE } from '../adapters/shipped/read-shipped-source.js';
import { isFile } from '../shared/files/read-text-file.js';
import { findLibraryProject } from './find-library-project.js';
import { writeEditorConfig } from './write-editor-config.js';

/** The options of `init`. */
export interface InitOptions {
  repoRoot: string;
  projectDir?: string;
  isDryRun: boolean;
  mcpifyVersion: string;
}

/** One planned change to a JSON file. */
interface JsonChange {
  file: string;
  description: string;
  apply: (json: Record<string, unknown>) => void;
}

/** Runs `init`. Returns the text to print. */
export function initLibrary(options: InitOptions): string {
  const project = findLibraryProject(options.repoRoot, options.projectDir);
  const rootPackageFile = join(options.repoRoot, 'package.json');
  if (!isFile(rootPackageFile)) throw new Error(`No package.json in ${options.repoRoot}.`);
  const distPath = toPosix(relative(options.repoRoot, project.distDir)) || '.';
  const script = `mcpify build --dist ${distPath} --docs .`;
  const changes: JsonChange[] = [];
  if (!project.packageJson.mcpify) {
    changes.push({
      file: project.packageJsonFile,
      description: `add "mcpify": { "data": "./${DEFAULT_DATA_FILE}" }`,
      apply: (json) => (json['mcpify'] = { data: `./${DEFAULT_DATA_FILE}` }),
    });
  }
  changes.push({
    file: rootPackageFile,
    description: `add script "build:mcp": "${script}" and devDependency "@ng-nomads/mcpify": "^${options.mcpifyVersion}"`,
    apply: (json) => {
      json['scripts'] = { ...(json['scripts'] as object | undefined), 'build:mcp': script };
      json['devDependencies'] = { ...(json['devDependencies'] as object | undefined), '@ng-nomads/mcpify': `^${options.mcpifyVersion}` };
    },
  });
  if (!options.isDryRun) for (const change of changes) applyChange(change);
  const verb = options.isDryRun ? 'Would change' : 'Changed';
  const lines = [
    `Library: ${project.packageJson.name} (${toPosix(relative(options.repoRoot, project.projectDir)) || '.'})`,
    ...changes.map((change) => `${verb} ${toPosix(relative(options.repoRoot, change.file))}: ${change.description}`),
    '',
    'Next steps:',
    '  1. npm install',
    '  2. Build the library (for example: ng build <library>), then: npm run build:mcp',
    `     This writes ${distPath}/${DEFAULT_DATA_FILE}. Publish ${distPath} as before.`,
    '  3. Tell the apps that use the library to add the MCP server:',
    '',
    writeEditorConfig([project.packageJson.name!], 'claude', options.mcpifyVersion).replace(/^/gm, '     '),
  ];
  return lines.join('\n');
}

function applyChange(change: JsonChange): void {
  const text = readFileSync(change.file, 'utf8');
  const json = JSON.parse(text) as Record<string, unknown>;
  change.apply(json);
  const indent = /^(\s+)"/m.exec(text)?.[1] ?? '  ';
  writeFileSync(change.file, `${JSON.stringify(json, null, indent)}${text.endsWith('\n') ? '\n' : ''}`);
}

function toPosix(path: string): string {
  return path.split('\\').join('/');
}
