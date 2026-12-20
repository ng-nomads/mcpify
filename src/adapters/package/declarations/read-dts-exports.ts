/**
 * Reads the public API of a package from its `.d.ts` entry files.
 * The type checker follows re-exports and chunk files, so an export from
 * `_button-chunk.d.ts` that the entry file re-exports is found.
 */
import ts from 'typescript';
import type { EntryPoint } from '../../../model/library-model.js';
import type { PartialExample, PartialItem } from '../../../model/source-result.js';
import { truncateText } from '../../../shared/text/clean-text.js';
import { createDtsProgram } from './create-dts-program.js';
import { listBaseClasses } from './list-base-classes.js';
import { readDtsClass } from './read-dts-class.js';
import { readJsDoc } from '../../../shared/ast/read-js-doc.js';
import { printType, readNamespaceNames } from './read-member-type.js';

const MAX_SIGNATURE_LENGTH = 2000;

/** The public API found in the `.d.ts` files. */
export interface DtsApi {
  items: PartialItem[];
  examples: PartialExample[];
  notes: string[];
}

/** Reads the exports of every entry point. An export seen twice keeps its first entry point. */
export function readDtsExports(packageDir: string, entryPoints: EntryPoint[]): DtsApi {
  const program = createDtsProgram(packageDir, entryPoints);
  const checker = program.getTypeChecker();
  const api: DtsApi = { items: [], examples: [], notes: [] };
  const seen = new Set<ts.Node>();
  for (const entry of entryPoints) {
    const sourceFile = entry.typesFile ? program.getSourceFile(entry.typesFile) : undefined;
    const moduleSymbol = sourceFile ? checker.getSymbolAtLocation(sourceFile) : undefined;
    if (!moduleSymbol) {
      api.notes.push(`No type exports in ${entry.importPath}.`);
      continue;
    }
    for (const exported of checker.getExportsOfModule(moduleSymbol)) {
      if (isPrivateName(exported.name)) continue;
      const target = exported.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
      const declaration = target.declarations?.[0];
      if (!declaration || seen.has(declaration)) continue;
      seen.add(declaration);
      readExport(declaration, target, exported.name, entry.importPath, api, checker);
    }
  }
  return api;
}

function readExport(
  declaration: ts.Declaration,
  symbol: ts.Symbol,
  name: string,
  importPath: string,
  api: DtsApi,
  checker: ts.TypeChecker,
): void {
  const namespaces = readNamespaceNames(declaration.getSourceFile());
  if (ts.isClassDeclaration(declaration)) {
    const bases = listBaseClasses(declaration, checker);
    const allNamespaces = new Set([declaration, ...bases].flatMap((node) => [...readNamespaceNames(node.getSourceFile())]));
    const { item, examples } = readDtsClass(declaration, name, allNamespaces, bases);
    api.items.push({ ...item, importPath });
    examples.forEach((code, index) => api.examples.push(toExample(name, code, index, importPath)));
    return;
  }
  const kind = readSymbolKind(declaration);
  if (!kind) return;
  const jsDoc = readJsDoc(declaration);
  api.items.push({
    name,
    kind,
    importPath,
    description: jsDoc.description,
    deprecated: jsDoc.deprecated,
    signature: readSignature(symbol, declaration, namespaces),
  });
}

function readSymbolKind(declaration: ts.Declaration): PartialItem['kind'] | undefined {
  if (ts.isFunctionDeclaration(declaration)) return 'function';
  if (ts.isVariableDeclaration(declaration)) return 'constant';
  if (ts.isInterfaceDeclaration(declaration) || ts.isTypeAliasDeclaration(declaration) || ts.isEnumDeclaration(declaration)) {
    return 'type';
  }
  return undefined;
}

function readSignature(symbol: ts.Symbol, declaration: ts.Declaration, namespaces: Set<string>): string {
  let text: string;
  if (ts.isVariableDeclaration(declaration)) {
    text = `const ${declaration.name.getText()}: ${printType(declaration.type, namespaces) ?? 'unknown'}`;
  } else if (ts.isFunctionDeclaration(declaration)) {
    text = (symbol.declarations ?? [declaration]).map((overload) => stripJsDoc(overload.getText())).join('\n');
  } else {
    text = declaration.getText();
  }
  for (const name of namespaces) text = text.split(`${name}.`).join('');
  return truncateText(text.replace(/^declare /gm, '').replace(/^export /gm, ''), MAX_SIGNATURE_LENGTH, '\n…');
}

function stripJsDoc(text: string): string {
  return text.replace(/\/\*\*[\s\S]*?\*\/\s*/g, '').replace(/\n\s*\n/g, '\n');
}

function toExample(itemName: string, code: string, index: number, importPath: string): PartialExample {
  const isTemplate = /^\s*</.test(code);
  return {
    id: `${itemName}-jsdoc-${index + 1}`.toLowerCase(),
    title: `${itemName} JSDoc example ${index + 1}`,
    itemName,
    importPath,
    html: isTemplate ? code : undefined,
    ts: isTemplate ? undefined : code,
    source: 'package',
  };
}

function isPrivateName(name: string): boolean {
  return name.startsWith('ɵ') || name.startsWith('_') || name === 'default';
}
