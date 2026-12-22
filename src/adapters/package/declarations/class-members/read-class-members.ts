/** Reads the inputs and outputs of a class from its members and JSDoc. */
import ts from 'typescript';
import { readPropertyName } from '../../../../shared/ast/parse-source.js';
import type { PartialInput, PartialOutput } from '../../../../model/source-result.js';
import { readJsDoc, type JsDocParts } from '../../../../shared/ast/read-js-doc.js';
import type { AngularDeclaration } from '../angular-metadata/read-angular-declaration.js';
import { printType, readInputType, readOutputType } from '../read-member-type.js';

export function readInput(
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

export function readOutput(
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

export function readFirstJsDoc(elements: ts.ClassElement[]): JsDocParts {
  for (const element of elements) {
    const docs = readJsDoc(element);
    if (docs.description || docs.deprecated || docs.defaultValue) return docs;
  }
  return { examples: [] };
}

/** Groups the members by name. Members of the nearest class come first. */
export function groupMembers(classes: ts.ClassDeclaration[]): Map<string, ts.ClassElement[]> {
  const members = new Map<string, ts.ClassElement[]>();
  for (const member of classes.flatMap((node) => [...node.members])) {
    const name = member.name ? readPropertyName(member.name) : undefined;
    if (!name) continue;
    members.set(name, [...(members.get(name) ?? []), member]);
  }
  return members;
}
