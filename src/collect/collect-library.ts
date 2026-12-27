/**
 * The core pipeline of both modes: locate the package, run every adapter,
 * merge the results into one `LibraryModel`.
 */
import { resolve } from 'node:path';
import type { SourceAdapter } from '../adapters/source-adapter.js';
import { packageAdapter } from '../adapters/package/read-package-source.js';
import { shippedAdapter } from '../adapters/shipped/read-shipped-source.js';
import { neoDocsAdapter } from '../adapters/neo-docs/read-neo-docs-source.js';
import { compodocAdapter } from '../adapters/compodoc/read-compodoc-source.js';
import { storybookAdapter } from '../adapters/storybook/read-storybook-source.js';
import { ngcodeAdapter } from '../adapters/ngcode/read-ngcode-source.js';
import type { LibraryModel } from '../model/library-model.js';
import { createEmptyResult, type SourceResult } from '../model/source-result.js';
import { locateInstalledPackage, readPackageFolder, type PackageLocation } from './locate-package.js';
import { mergeResults } from './merge/merge-results.js';

/** What to collect. Give `packageName` (consumer mode) or `packageFolder` (a built dist folder). */
export interface CollectOptions {
  packageName?: string;
  packageFolder?: string;
  /** The folder to search `node_modules` from (default: the current folder). */
  root?: string;
  /** Folders with docs sources (Storybook, Compodoc, neo-docs, stories, MDX). */
  docsDirs?: string[];
  /** Read the shipped data file (default true). `mcpify build` turns it off. */
  readShipped?: boolean;
}

/** All adapters, in the order that they run. The optional ngcode adapter is last, so it only fills gaps. */
export const ADAPTERS: SourceAdapter[] = [packageAdapter, shippedAdapter, neoDocsAdapter, compodocAdapter, storybookAdapter, ngcodeAdapter];

/** Collects the model of one library. */
export function collectLibrary(options: CollectOptions): LibraryModel {
  const location = locatePackage(options);
  const docsDirs = (options.docsDirs ?? []).map((folder) => resolve(folder));
  const context = { ...location, docsDirs, libraryName: location?.packageJson.name ?? options.packageName };
  const results: SourceResult[] = [];
  for (const adapter of ADAPTERS) {
    if (adapter.source === 'shipped' && options.readShipped === false) continue;
    const result = runAdapter(adapter, context);
    if (!isLeftOut(adapter, result)) results.push(result);
  }
  return mergeResults(results, options.packageName ?? location?.packageJson.name ?? 'unknown-library');
}

/** An optional source that found nothing and has no notes is left out of the model. */
function isLeftOut(adapter: SourceAdapter, result: SourceResult): boolean {
  return adapter.optional === true && !result.report.found && result.report.notes.length === 0;
}

function locatePackage(options: CollectOptions): PackageLocation | undefined {
  if (options.packageFolder) return readPackageFolder(options.packageFolder);
  if (options.packageName) return locateInstalledPackage(options.packageName, options.root ?? process.cwd());
  return undefined;
}

/** Runs one adapter. An adapter error becomes a note, so one bad file does not stop the server. */
function runAdapter(adapter: SourceAdapter, context: Parameters<SourceAdapter['read']>[0]): SourceResult {
  try {
    return adapter.read(context);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return createEmptyResult(adapter.source, [`The ${adapter.source} adapter failed: ${message}`]);
  }
}
