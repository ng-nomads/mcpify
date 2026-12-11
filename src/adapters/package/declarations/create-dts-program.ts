/**
 * Makes a TypeScript program over the `.d.ts` files of one package.
 * Only files of the package are loaded: relative imports and imports of the
 * package itself. Other packages (for example `@angular/core`) stay unresolved,
 * which keeps the program small. Nothing is emitted and nothing runs.
 */
import ts from 'typescript';
import { isInside } from '../../../shared/files/read-text-file.js';
import type { EntryPoint } from '../../../model/library-model.js';

/** Makes the program. `entryPoints` map self imports (`@acme/ui/button`) to their files. */
export function createDtsProgram(packageDir: string, entryPoints: EntryPoint[]): ts.Program {
  const options: ts.CompilerOptions = {
    noEmit: true,
    noResolve: false,
    skipLibCheck: true,
    noLib: true,
    types: [],
    allowJs: false,
    target: ts.ScriptTarget.Latest,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
  };
  const host = ts.createCompilerHost(options, true);
  const selfImports = new Map(
    entryPoints.filter((entry) => entry.typesFile).map((entry) => [entry.importPath, entry.typesFile!]),
  );
  host.resolveModuleNameLiterals = (literals, containingFile) =>
    literals.map((literal) => ({
      resolvedModule: resolveInPackage(literal.text, containingFile, packageDir, selfImports, options, host),
    }));
  host.getDefaultLibFileName = () => 'lib.d.ts';
  const rootNames = [...new Set(selfImports.values())];
  return ts.createProgram({ rootNames, options, host });
}

function resolveInPackage(
  moduleName: string,
  containingFile: string,
  packageDir: string,
  selfImports: Map<string, string>,
  options: ts.CompilerOptions,
  host: ts.CompilerHost,
): ts.ResolvedModuleFull | undefined {
  const selfFile = selfImports.get(moduleName);
  if (selfFile) return toResolved(selfFile);
  if (!moduleName.startsWith('.')) return undefined;
  const result = ts.resolveModuleName(moduleName, containingFile, options, host).resolvedModule;
  if (!result || !isInside(packageDir, result.resolvedFileName)) return undefined;
  return result;
}

function toResolved(fileName: string): ts.ResolvedModuleFull {
  return { resolvedFileName: fileName, extension: ts.Extension.Dts, isExternalLibraryImport: false };
}
