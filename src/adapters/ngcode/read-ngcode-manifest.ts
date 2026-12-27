/**
 * Finds and reads the ngcode manifests in the docs folders and the package
 * folder. A file that is not valid gives a problem text, never an error.
 */
import { resolve } from 'node:path';
import { findFirstFile, isFolder, readJsonFile } from '../../shared/files/read-text-file.js';
import { NGCODE_MANIFEST_CANDIDATES, NGCODE_SCHEMA_VERSION, type NgcodeManifest } from './ngcode-manifest-types.js';

/** One manifest file: the parsed manifest, or the reason why it was skipped. */
export interface ManifestFile {
  path: string;
  manifest?: NgcodeManifest;
  problem?: string;
}

/** Returns the manifest path of each folder, each path one time. */
export function findManifestPaths(folders: string[]): string[] {
  const paths = new Set<string>();
  for (const folder of folders) {
    if (!isFolder(folder)) continue;
    const path = findFirstFile(folder, NGCODE_MANIFEST_CANDIDATES);
    if (path) paths.add(resolve(path));
  }
  return [...paths];
}

/** Reads one manifest file and checks its shape. */
export function readManifestFile(path: string): ManifestFile {
  const json = readJsonFile<NgcodeManifest>(path);
  const problem = checkManifest(json);
  return problem ? { path, problem } : { path, manifest: json };
}

function checkManifest(json: NgcodeManifest | undefined): string | undefined {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return 'not valid JSON. Skipped.';
  if (json.schemaVersion !== NGCODE_SCHEMA_VERSION) return describeVersionProblem(json.schemaVersion);
  if (!Array.isArray(json.components)) return 'no components list. Skipped.';
  return undefined;
}

function describeVersionProblem(version: unknown): string {
  const isNewer = typeof version === 'number' && version > NGCODE_SCHEMA_VERSION;
  const hint = isNewer ? ' Update @ng-nomads/mcpify.' : '';
  return `schema version ${String(version)} is not supported (this mcpify reads ${NGCODE_SCHEMA_VERSION}). Skipped.${hint}`;
}
