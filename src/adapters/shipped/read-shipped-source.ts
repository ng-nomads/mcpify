/**
 * The `shipped` adapter: reads the data file that `mcpify build` wrote into
 * the published package (`mcp/library.json`). The file holds the docs of the
 * author build (Storybook, Compodoc, neo-docs), which a consumer cannot see.
 */
import { SCHEMA_VERSION, type LibraryModel } from '../../model/library-model.js';
import { countItems, createEmptyResult, type SourceResult } from '../../model/source-result.js';
import { findFirstFile, readJsonFile, resolveInside } from '../../shared/files/read-text-file.js';
import type { AdapterContext, PackageJson, SourceAdapter } from '../source-adapter.js';

/** The default path of the data file in a package. */
export const DEFAULT_DATA_FILE = 'mcp/library.json';

/** Returns the path of the data file that `package.json` names, relative to the package. */
export function readDataFilePath(packageJson: PackageJson | undefined): string {
  const field = packageJson?.mcpify;
  if (typeof field === 'string') return field;
  if (field && typeof field.data === 'string') return field.data;
  return DEFAULT_DATA_FILE;
}

/** Reads the shipped data file. */
export const shippedAdapter: SourceAdapter = {
  source: 'shipped',
  read(context: AdapterContext): SourceResult {
    const { packageDir, packageJson } = context;
    if (!packageDir) return createEmptyResult('shipped');
    const named = readDataFilePath(packageJson);
    if (!resolveInside(packageDir, named)) {
      return createEmptyResult('shipped', [`The data file path "${named}" is outside the package. Skipped.`]);
    }
    const path = findFirstFile(packageDir, [named]);
    if (!path) return createEmptyResult('shipped');
    const model = readJsonFile<LibraryModel>(path);
    const problem = checkModel(model);
    if (problem || !model) return createEmptyResult('shipped', [`${path}: ${problem}`]);
    return toResult(model, path, packageJson?.version);
  },
};

function checkModel(model: LibraryModel | undefined): string | undefined {
  if (!model || typeof model !== 'object') return 'not valid JSON.';
  if (model.generator !== 'mcpify') return 'not an mcpify data file.';
  if (model.schemaVersion > SCHEMA_VERSION) {
    return `schema version ${model.schemaVersion} is newer than this mcpify (${SCHEMA_VERSION}). Update @ng-nomads/mcpify.`;
  }
  if (!Array.isArray(model.items)) return 'no items.';
  return undefined;
}

function toResult(model: LibraryModel, path: string, packageVersion: string | undefined): SourceResult {
  const result = createEmptyResult('shipped');
  result.report.found = true;
  result.report.locations.push(path);
  if (packageVersion && model.version && model.version !== packageVersion) {
    result.report.notes.push(`The data file is for version ${model.version}, the package is ${packageVersion}.`);
  }
  result.library = {
    name: model.name,
    version: model.version,
    description: model.description,
    angularVersion: model.angularVersion,
  };
  result.items = model.items.map(({ sources: _sources, fieldSources: _fieldSources, ...rest }) => ({
    ...rest,
    inputs: (rest.inputs ?? []).map(({ sources: _inputSources, ...input }) => input),
    outputs: (rest.outputs ?? []).map(({ sources: _outputSources, ...output }) => output),
  }));
  result.examples = (model.examples ?? []).map((example) => ({ ...example, source: 'shipped' }));
  result.pages = (model.pages ?? []).map((page) => ({ ...page, source: 'shipped' }));
  result.report.counts = { ...countItems(result.items), examples: result.examples.length, pages: result.pages.length };
  const authorSources = (model.sources ?? []).filter((report) => report.found).map((report) => report.source);
  if (authorSources.length > 0) result.report.notes.push(`Built from: ${authorSources.join(', ')}.`);
  return result;
}
