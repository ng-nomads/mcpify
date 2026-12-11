/**
 * Command `config`: prints the editor config that starts mcpify for an app.
 */
import { writeEditorConfig } from '../author/write-editor-config.js';
import { isPackageName } from '../collect/locate-package.js';
import type { CliOptions } from './read-cli-options.js';

/** Returns the config text. */
export function runConfig(options: CliOptions, mcpifyVersion: string): string {
  if (options.packages.length === 0) throw new Error('config needs --package <name>.');
  const invalid = options.packages.find((name) => !isPackageName(name));
  if (invalid) throw new Error(`"${invalid}" is not a package name.`);
  return writeEditorConfig(options.packages, options.editor, mcpifyVersion);
}
