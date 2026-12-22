/** Reads the input and output maps of an Angular declaration type. */
import ts from 'typescript';
import { readPropertyName } from '../../../../shared/ast/parse-source.js';
import { readBooleanType, readStringType, readTypeLiteralFields } from './read-type-literal.js';

/** One input in the declaration: class property to public name. */
export interface DeclaredInput {
  property: string;
  name: string;
  required: boolean;
  isSignal: boolean;
}

export function readInputMap(node: ts.TypeNode | undefined): DeclaredInput[] {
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

export function readOutputMap(node: ts.TypeNode | undefined): Array<{ property: string; name: string }> {
  if (!node || !ts.isTypeLiteralNode(node)) return [];
  const outputs: Array<{ property: string; name: string }> = [];
  for (const [property, type] of readTypeLiteralFields(node)) {
    outputs.push({ property, name: readStringType(type) ?? property });
  }
  return outputs;
}
