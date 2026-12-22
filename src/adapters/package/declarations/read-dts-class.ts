/**
 * Turns one exported class of a `.d.ts` file into a partial item:
 * kind, selector, inputs, outputs, content slots, methods and JSDoc.
 */
import ts from 'typescript';
import type { PartialItem } from '../../../model/source-result.js';
import { readClassName } from './list-base-classes.js';
import { readAngularDeclaration, type AngularDeclaration } from './angular-metadata/read-angular-declaration.js';
import { groupMembers, readInput, readOutput } from './class-members/read-class-members.js';
import { readMethods } from './class-members/read-class-methods.js';
import { readJsDoc } from '../../../shared/ast/read-js-doc.js';

/** The result for one class: the item and the `@example` blocks of its JSDoc. */
export interface DtsClassResult {
  item: PartialItem;
  examples: string[];
}

/** Reads a class declaration. `exportName` is the name in the public API, `bases` are its base classes. */
export function readDtsClass(node: ts.ClassDeclaration, exportName: string, namespaces: Set<string>, bases: ts.ClassDeclaration[] = []): DtsClassResult {
  const declaration = addInheritedMembers(readAngularDeclaration(node), bases);
  const members = groupMembers([node, ...bases]);
  const jsDoc = readJsDoc(node);
  const partialItem: PartialItem = {
    name: exportName,
    kind: declaration?.kind ?? 'class',
    description: jsDoc.description,
    deprecated: jsDoc.deprecated,
    methods: readMethods([node, ...bases], namespaces, declaration),
    extends: readBaseClass(node),
    baseClasses: bases.length > 0 ? bases.map(readClassName) : undefined,
    abstract: node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.AbstractKeyword) || undefined,
  };
  if (declaration) applyDeclaration(partialItem, declaration, members, namespaces);
  return { item: partialItem, examples: jsDoc.examples };
}

/** Adds the inputs and outputs of the base classes. The nearest class wins. */
function addInheritedMembers(declaration: AngularDeclaration | undefined, bases: ts.ClassDeclaration[]): AngularDeclaration | undefined {
  if (declaration?.kind !== 'component' && declaration?.kind !== 'directive') return declaration;
  const inherited = bases.map((base) => readAngularDeclaration(base)).filter((base) => base !== undefined);
  return {
    ...declaration,
    inputs: keepFirst([declaration, ...inherited].flatMap((part) => part.inputs)),
    outputs: keepFirst([declaration, ...inherited].flatMap((part) => part.outputs)),
  };
}

function keepFirst<T extends { property: string }>(members: T[]): T[] {
  return members.filter((member, index) => members.findIndex((other) => other.property === member.property) === index);
}

function applyDeclaration(
  partialItem: PartialItem,
  declaration: AngularDeclaration,
  members: Map<string, ts.ClassElement[]>,
  namespaces: Set<string>,
): void {
  partialItem.selector = declaration.selector;
  partialItem.pipeName = declaration.pipeName;
  partialItem.exportAs = declaration.exportAs;
  partialItem.standalone = declaration.standalone;
  partialItem.exports = declaration.exports;
  partialItem.slots = declaration.contentSelectors.map((selector) => ({ selector }));
  partialItem.inputs = declaration.inputs.map((input) => readInput(input, members, namespaces));
  partialItem.outputs = declaration.outputs.map((output) => readOutput(output, members, namespaces));
}

/** Returns the name of the class in `extends`, without namespace or type arguments. */
function readBaseClass(node: ts.ClassDeclaration): string | undefined {
  const clause = node.heritageClauses?.find((heritage) => heritage.token === ts.SyntaxKind.ExtendsKeyword);
  const expression = clause?.types[0]?.expression;
  if (!expression) return undefined;
  return expression.getText().split('.').pop();
}

