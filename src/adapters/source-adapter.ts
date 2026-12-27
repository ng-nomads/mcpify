/**
 * The contract of a source adapter. An adapter is a pure reader: it reads
 * files as text, never imports library code and makes no network calls.
 */
import type { SourceName } from '../model/library-model.js';
import type { SourceResult } from '../model/source-result.js';

/** The fields of `package.json` that mcpify reads. */
export interface PackageJson {
  name?: string;
  version?: string;
  description?: string;
  exports?: unknown;
  types?: string;
  typings?: string;
  module?: string;
  main?: string;
  peerDependencies?: Record<string, string>;
  dependencies?: Record<string, string>;
  mcpify?: string | { data?: string };
}

/** What an adapter gets. */
export interface AdapterContext {
  /** The folder of the library package (in node_modules or a built dist folder). */
  packageDir?: string;
  packageJson?: PackageJson;
  /** Folders with docs sources: Storybook, Compodoc, neo-docs data, stories, MDX. */
  docsDirs: string[];
  /** The package name that the docs sources must match (neo-docs sites with more than one library). */
  libraryName?: string;
}

/** One source adapter. */
export interface SourceAdapter {
  source: SourceName;
  /**
   * An optional source is left out of the model when it finds nothing and has
   * no notes. Then the output is the same as without the adapter.
   */
  optional?: boolean;
  read(context: AdapterContext): SourceResult;
}
