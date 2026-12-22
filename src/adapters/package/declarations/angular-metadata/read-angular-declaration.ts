/**
 * Reads the Angular metadata that the compiler writes into a `.d.ts` class:
 * `static ɵcmp: ɵɵComponentDeclaration<T, Selector, ExportAs, Inputs, Outputs,
 * Queries, NgContentSelectors, Standalone, ...>` and the same for `ɵdir`,
 * `ɵpipe`, `ɵmod` and `ɵprov`. It reads the type arguments as syntax only.
 */
import ts from 'typescript';
import { readPropertyName } from '../../../../shared/ast/parse-source.js';
import { PLACEHOLDER_SELECTOR, type ItemKind } from '../../../../model/library-model.js';
import { readOutputMap, readInputMap, type DeclaredInput } from './read-declared-members.js';
import { readBooleanType, readStringTuple, readStringType, readTypeofTuple } from './read-type-literal.js';

export type { DeclaredInput };

/** The Angular metadata of one class. */
export interface AngularDeclaration {
  kind: Extract<ItemKind, 'component' | 'directive' | 'pipe' | 'service' | 'ngmodule'>;
  selector?: string;
  pipeName?: string;
  exportAs?: string[];
  inputs: DeclaredInput[];
  /** Class property to public output name. */
  outputs: Array<{ property: string; name: string }>;
  contentSelectors: string[];
  standalone?: boolean;
  /** For an NgModule: the names that it exports. */
  exports?: string[];
}

const DECLARATION_FIELDS: Record<string, AngularDeclaration['kind']> = {
  ɵcmp: 'component',
  ɵdir: 'directive',
  ɵpipe: 'pipe',
  ɵmod: 'ngmodule',
  ɵprov: 'service',
};

/** Returns the Angular metadata of a class, or undefined for a plain class. */
export function readAngularDeclaration(classNode: ts.ClassDeclaration): AngularDeclaration | undefined {
  const fields = new Map<string, ts.TypeNode[]>();
  for (const member of classNode.members) {
    if (!ts.isPropertyDeclaration(member) || !member.type || !ts.isTypeReferenceNode(member.type)) continue;
    const name = readPropertyName(member.name);
    if (name && name in DECLARATION_FIELDS) fields.set(name, [...(member.type.typeArguments ?? [])]);
  }
  for (const field of ['ɵcmp', 'ɵdir', 'ɵpipe', 'ɵmod', 'ɵprov']) {
    const typeArguments = fields.get(field);
    if (typeArguments) return toDeclaration(DECLARATION_FIELDS[field]!, typeArguments);
  }
  return undefined;
}

function toDeclaration(kind: AngularDeclaration['kind'], args: ts.TypeNode[]): AngularDeclaration {
  const declaration: AngularDeclaration = { kind, inputs: [], outputs: [], contentSelectors: [] };
  if (kind === 'component' || kind === 'directive') {
    declaration.selector = readSelector(args[1]);
    declaration.exportAs = readExportAs(args[2]);
    declaration.inputs = readInputMap(args[3]);
    declaration.outputs = readOutputMap(args[4]);
    declaration.contentSelectors = readStringTuple(args[6]);
    declaration.standalone = readBooleanType(args[7]);
  } else if (kind === 'pipe') {
    declaration.pipeName = readStringType(args[1]);
    declaration.standalone = readBooleanType(args[2]);
  } else if (kind === 'ngmodule') {
    declaration.exports = readTypeofTuple(args[3]);
  }
  return declaration;
}

/** Reads the selector. Angular's placeholder `ng-component` means "no selector". */
function readSelector(node: ts.TypeNode | undefined): string | undefined {
  const selector = readStringType(node)?.trim();
  return selector && selector !== PLACEHOLDER_SELECTOR ? selector : undefined;
}

function readExportAs(node: ts.TypeNode | undefined): string[] | undefined {
  const single = readStringType(node);
  if (single !== undefined) return single.split(',').map((name) => name.trim()).filter(Boolean);
  const names = readStringTuple(node);
  return names.length > 0 ? names : undefined;
}
