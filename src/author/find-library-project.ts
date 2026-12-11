/**
 * Finds the Angular library project in a repo: the folder with
 * `ng-package.json`, its `package.json` and its build output folder.
 */
import { dirname, join, relative, resolve } from 'node:path';
import { isFile, readJsonFile } from '../shared/files/read-text-file.js';
import { walkFiles } from '../shared/files/walk-files.js';
import type { PackageJson } from '../adapters/source-adapter.js';

/** One library project. */
export interface LibraryProject {
  projectDir: string;
  packageJsonFile: string;
  packageJson: PackageJson;
  /** The ng-packagr output folder (the package that is published). */
  distDir: string;
}

interface NgPackageJson {
  dest?: string;
}

/** Finds the library project. `projectDir` picks one when the repo has more than one. */
export function findLibraryProject(repoRoot: string, projectDir?: string): LibraryProject {
  if (projectDir) return readProject(resolve(repoRoot, projectDir));
  const files = walkFiles(repoRoot, { match: (name) => name === 'ng-package.json', skip: ['dist'], maxDepth: 5 });
  if (files.length === 0) throw new Error('No ng-package.json found. Run this in an Angular library repo, or use --project <dir>.');
  if (files.length > 1) {
    const list = files.map((file) => `  ${relative(repoRoot, dirname(file)) || '.'}`).join('\n');
    throw new Error(`More than one library found. Pick one with --project <dir>:\n${list}`);
  }
  return readProject(dirname(files[0]!));
}

function readProject(projectDir: string): LibraryProject {
  const ngPackageFile = join(projectDir, 'ng-package.json');
  const packageJsonFile = join(projectDir, 'package.json');
  if (!isFile(packageJsonFile)) throw new Error(`No package.json in ${projectDir}.`);
  const packageJson = readJsonFile<PackageJson>(packageJsonFile);
  if (!packageJson?.name) throw new Error(`${packageJsonFile} has no name.`);
  const ngPackage = isFile(ngPackageFile) ? readJsonFile<NgPackageJson>(ngPackageFile) : undefined;
  const distDir = resolve(projectDir, ngPackage?.dest ?? 'dist');
  return { projectDir, packageJsonFile, packageJson, distDir };
}
