/**
 * Reads the Angular metadata that the compiler writes into a `.d.ts` class:
 * `static ɵcmp: ɵɵComponentDeclaration<T, Selector, ExportAs, Inputs, Outputs,
 * Queries, NgContentSelectors, Standalone, ...>` and the same for `ɵdir`,
 * `ɵpipe`, `ɵmod` and `ɵprov`. It reads the type arguments as syntax only.
 */
import ts from 'typescript';
import { readPropertyName } from '../../../shared/ast/parse-source.js';
import { PLACEHOLDER_SELECTOR, type ItemKind } from '../../../model/library-model.js';

/** One input in the declaration: class property to public name. */
export interface DeclaredInput {
  property: string;
  name: string;
  required: boolean;
  isSignal: boolean;
}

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

function readInputMap(node: ts.TypeNode | undefined): DeclaredInput[] {
  if (!node || !ts.isTypeLiteralNode(node)) return [];
  const inputs: DeclaredInput[] = [];
  for (const member of node.members) {
    if (!ts.isPropertySignature(member) || !member.type) continue;
    const property = readPropertyName(member.name);
    if (!property) continue;
    const alias = readStringType(member.type);
    if (alias !== undefined) {
      inputs.push({ property, name: alias, required: false, isSignal: false });
      continue;
    }
    if (!ts.isTypeLiteralNode(member.type)) continue;
    const fields = readTypeLiteralFields(member.type);
    inputs.push({
      property,
      name: readStringType(fields.get('alias')) ?? property,
      required: readBooleanType(fields.get('required')) ?? false,
      isSignal: readBooleanType(fields.get('isSignal')) ?? false,
    });
  }
  return inputs;
}

function readOutputMap(node: ts.TypeNode | undefined): Array<{ property: string; name: string }> {
  if (!node || !ts.isTypeLiteralNode(node)) return [];
  const outputs: Array<{ property: string; name: string }> = [];
  for (const [property, type] of readTypeLiteralFields(node)) {
    outputs.push({ property, name: readStringType(type) ?? property });
  }
  return outputs;
}

function readTypeLiteralFields(node: ts.TypeLiteralNode): Map<string, ts.TypeNode> {
  const fields = new Map<string, ts.TypeNode>();
  for (const member of node.members) {
    const name = ts.isPropertySignature(member) ? readPropertyName(member.name) : undefined;
    if (name && ts.isPropertySignature(member) && member.type) fields.set(name, member.type);
  }
  return fields;
}

function readExportAs(node: ts.TypeNode | undefined): string[] | undefined {
  const single = readStringType(node);
  if (single !== undefined) return single.split(',').map((name) => name.trim()).filter(Boolean);
  const names = readStringTuple(node);
  return names.length > 0 ? names : undefined;
}

function readStringTuple(node: ts.TypeNode | undefined): string[] {
  if (!node || !ts.isTupleTypeNode(node)) return [];
  return node.elements.map((element) => readStringType(element)).filter((text): text is string => text !== undefined);
}

function readTypeofTuple(node: ts.TypeNode | undefined): string[] | undefined {
  if (!node || !ts.isTupleTypeNode(node)) return undefined;
  return node.elements
    .filter(ts.isTypeQueryNode)
    .map((query) => query.exprName.getText().split('.').pop() ?? '')
    .filter(Boolean);
}

function readStringType(node: ts.TypeNode | undefined): string | undefined {
  if (node && ts.isLiteralTypeNode(node) && ts.isStringLiteral(node.literal)) return node.literal.text;
  return undefined;
}

function readBooleanType(node: ts.TypeNode | undefined): boolean | undefined {
  if (!node || !ts.isLiteralTypeNode(node)) return undefined;
  if (node.literal.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.literal.kind === ts.SyntaxKind.FalseKeyword) return false;
  return undefined;
}
