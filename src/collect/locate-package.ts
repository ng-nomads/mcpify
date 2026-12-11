/**
 * Finds the folder of an installed package without running code:
 * it looks for `node_modules/<name>/package.json` in the root folder and in
 * each parent folder, like Node does.
 */
import { realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { PackageJson } from '../adapters/source-adapter.js';
import { isFile, readJsonFile } from '../shared/files/read-text-file.js';

/** A package folder and its `package.json`. */
export interface PackageLocation {
  packageDir: string;
  packageJson: PackageJson;
}

const PACKAGE_NAME = /^(@[a-z0-9][\w.-]*\/)?[a-z0-9][\w.-]*$/i;

/** Returns true when `name` is a valid npm package name (no path parts). */
export function isPackageName(name: string): boolean {
  return PACKAGE_NAME.test(name) && !name.includes('..');
}

/** Finds an installed package from `root` up. Throws with a clear message when it is not found. */
export function locateInstalledPackage(name: string, root: string): PackageLocation {
  if (!isPackageName(name)) throw new Error(`"${name}" is not a package name.`);
  let folder = resolve(root);
  for (;;) {
    const candidate = join(folder, 'node_modules', name);
    if (isFile(join(candidate, 'package.json'))) return readLocation(candidate);
    const parent = dirname(folder);
    if (parent === folder) break;
    folder = parent;
  }
  throw new Error(`Package "${name}" is not installed in ${resolve(root)} or a parent folder. Run npm install, or use --root.`);
}

/** Reads a package folder (for example the dist folder of a library build). */
export function readPackageFolder(folder: string): PackageLocation {
  const packageDir = resolve(folder);
  if (!isFile(join(packageDir, 'package.json'))) throw new Error(`No package.json in ${packageDir}.`);
  return readLocation(packageDir);
}

function readLocation(folder: string): PackageLocation {
  const packageDir = realpathSync(folder);
  const packageJson = readJsonFile<PackageJson>(join(packageDir, 'package.json'));
  if (!packageJson) throw new Error(`Cannot read ${join(packageDir, 'package.json')}.`);
  return { packageDir, packageJson };
}
