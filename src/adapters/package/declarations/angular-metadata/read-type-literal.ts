/** Small readers for string, boolean, tuple and object type literals in a `.d.ts` file. */
import ts from 'typescript';
import { readPropertyName } from '../../../../shared/ast/parse-source.js';

export function readTypeLiteralFields(node: ts.TypeLiteralNode): Map<string, ts.TypeNode> {
  const fields = new Map<string, ts.TypeNode>();
  for (const member of node.members) {
    const name = ts.isPropertySignature(member) ? readPropertyName(member.name) : undefined;
    if (name && ts.isPropertySignature(member) && member.type) fields.set(name, member.type);
  }
  return fields;
}

export function readStringTuple(node: ts.TypeNode | undefined): string[] {
  if (!node || !ts.isTupleTypeNode(node)) return [];
  return node.elements.map((element) => readStringType(element)).filter((text): text is string => text !== undefined);
}

export function readTypeofTuple(node: ts.TypeNode | undefined): string[] | undefined {
  if (!node || !ts.isTupleTypeNode(node)) return undefined;
  return node.elements
    .filter(ts.isTypeQueryNode)
    .map((query) => query.exprName.getText().split('.').pop() ?? '')
    .filter(Boolean);
}

export function readStringType(node: ts.TypeNode | undefined): string | undefined {
  if (node && ts.isLiteralTypeNode(node) && ts.isStringLiteral(node.literal)) return node.literal.text;
  return undefined;
}

export function readBooleanType(node: ts.TypeNode | undefined): boolean | undefined {
  if (!node || !ts.isLiteralTypeNode(node)) return undefined;
  if (node.literal.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.literal.kind === ts.SyntaxKind.FalseKeyword) return false;
  return undefined;
}
