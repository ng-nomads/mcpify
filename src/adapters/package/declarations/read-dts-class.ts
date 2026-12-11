/**
 * Turns one exported class of a `.d.ts` file into a partial item:
 * kind, selector, inputs, outputs, content slots, methods and JSDoc.
 */
import ts from 'typescript';
import { readPropertyName } from '../../../shared/ast/parse-source.js';
import type { PartialInput, PartialItem, PartialOutput } from '../../../model/source-result.js';
import type { MethodMember } from '../../../model/library-model.js';
import { readAngularDeclaration, type AngularDeclaration } from './read-angular-declaration.js';
import { readJsDoc, type JsDocParts } from '../../../shared/ast/read-js-doc.js';
import { printType, readInputType, readOutputType } from './read-member-type.js';

const LIFECYCLE_HOOKS = new Set([
  'ngOnInit', 'ngOnChanges', 'ngDoCheck', 'ngAfterContentInit', 'ngAfterContentChecked',
  'ngAfterViewInit', 'ngAfterViewChecked', 'ngOnDestroy', 'writeValue', 'registerOnChange',
  'registerOnTouched', 'setDisabledState', 'validate', 'registerOnValidatorChange',
]);
const MAX_METHODS = 40;

/** The result for one class: the item and the `@example` blocks of its JSDoc. */
export interface DtsClassResult {
  item: PartialItem;
  examples: string[];
}

/** Reads a class declaration. `exportName` is the name in the public API. */
export function readDtsClass(node: ts.ClassDeclaration, exportName: string, namespaces: Set<string>): DtsClassResult {
  const declaration = readAngularDeclaration(node);
  const members = groupMembers(node);
  const jsDoc = readJsDoc(node);
  const partialItem: PartialItem = {
    name: exportName,
    kind: declaration?.kind ?? 'class',
    description: jsDoc.description,
    deprecated: jsDoc.deprecated,
    methods: readMethods(node, namespaces, declaration),
    extends: readBaseClass(node),
    abstract: node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.AbstractKeyword) || undefined,
  };
  if (declaration) applyDeclaration(partialItem, declaration, members, namespaces);
  return { item: partialItem, examples: jsDoc.examples };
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

function readInput(
  input: AngularDeclaration['inputs'][number],
  members: Map<string, ts.ClassElement[]>,
  namespaces: Set<string>,
): PartialInput {
  const elements = members.get(input.property) ?? [];
  const typed = elements.find((element) => ts.isSetAccessorDeclaration(element)) ?? elements[0];
  const inputType = typed ? readInputType(typed, namespaces) : { api: input.isSignal ? 'signal' as const : 'decorator' as const };
  const acceptType = members.get(`ngAcceptInputType_${input.property}`)?.[0];
  const docs = readFirstJsDoc(elements);
  const acceptText = acceptType && ts.isPropertyDeclaration(acceptType) ? printType(acceptType.type, namespaces) : undefined;
  const useAcceptText = acceptText !== undefined && !/^(unknown|any)$/.test(acceptText);
  return {
    name: input.name,
    property: input.property,
    type: useAcceptText ? acceptText : inputType.type,
    required: input.required || undefined,
    api: inputType.api,
    description: docs.description,
    deprecated: docs.deprecated,
    defaultValue: docs.defaultValue,
  };
}

function readOutput(
  output: { property: string; name: string },
  members: Map<string, ts.ClassElement[]>,
  namespaces: Set<string>,
): PartialOutput {
  const element = members.get(output.property)?.[0];
  const outputType = element ? readOutputType(element, namespaces) : { fromModel: false };
  const docs = element ? readJsDoc(element) : { description: undefined };
  return {
    name: output.name,
    property: output.property,
    type: outputType.type,
    fromModel: outputType.fromModel || undefined,
    description: outputType.fromModel ? `Emits when \`${output.property}\` changes (two-way binding).` : docs.description,
  };
}

function readMethods(node: ts.ClassDeclaration, namespaces: Set<string>, declaration?: AngularDeclaration): MethodMember[] {
  if (declaration?.kind === 'pipe' || declaration?.kind === 'ngmodule') return [];
  const methods: MethodMember[] = [];
  for (const member of node.members) {
    if (!ts.isMethodDeclaration(member) || !isPublic(member)) continue;
    const name = readPropertyName(member.name);
    if (!name || name.startsWith('ɵ') || name.startsWith('_') || LIFECYCLE_HOOKS.has(name)) continue;
    const parameters = member.parameters.map((parameter) => parameter.getText()).join(', ');
    const returnType = printType(member.type, namespaces) ?? 'void';
    const isStatic = member.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.StaticKeyword);
    let signature = `${isStatic ? 'static ' : ''}${name}(${parameters}): ${returnType}`;
    for (const space of namespaces) signature = signature.split(`${space}.`).join('');
    methods.push({ name, signature, description: readJsDoc(member).description });
    if (methods.length >= MAX_METHODS) break;
  }
  return methods;
}

/** Returns the name of the class in `extends`, without namespace or type arguments. */
function readBaseClass(node: ts.ClassDeclaration): string | undefined {
  const clause = node.heritageClauses?.find((heritage) => heritage.token === ts.SyntaxKind.ExtendsKeyword);
  const expression = clause?.types[0]?.expression;
  if (!expression) return undefined;
  return expression.getText().split('.').pop();
}

function readFirstJsDoc(elements: ts.ClassElement[]): JsDocParts {
  for (const element of elements) {
    const docs = readJsDoc(element);
    if (docs.description || docs.deprecated || docs.defaultValue) return docs;
  }
  return { examples: [] };
}

function groupMembers(node: ts.ClassDeclaration): Map<string, ts.ClassElement[]> {
  const members = new Map<string, ts.ClassElement[]>();
  for (const member of node.members) {
    const name = member.name ? readPropertyName(member.name) : undefined;
    if (!name) continue;
    members.set(name, [...(members.get(name) ?? []), member]);
  }
  return members;
}

function isPublic(member: ts.ClassElement): boolean {
  if (member.name && ts.isPrivateIdentifier(member.name)) return false;
  const flags = ts.getCombinedModifierFlags(member as ts.Declaration);
  return (flags & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected)) === 0;
}
