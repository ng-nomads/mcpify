/**
 * Reads the type of a class member in a `.d.ts` file and finds how an input
 * or output is declared: `InputSignal<T>`, `InputSignalWithTransform<T, U>`,
 * `ModelSignal<T>`, `OutputEmitterRef<T>`, `EventEmitter<T>`, or a plain type.
 */
import ts from 'typescript';
import type { InputApi } from '../../../model/library-model.js';

/** The type of an input as a template sees it. */
export interface InputType {
  api: InputApi;
  type?: string;
}

const SIGNAL_INPUTS = new Set(['InputSignal', 'InputSignalWithTransform']);
const OUTPUT_WRAPPERS = new Set(['OutputEmitterRef', 'EventEmitter', 'OutputRef', 'Subject', 'Observable', 'BehaviorSubject']);

/** Returns the names of `import * as name` in a file. They are removed from type text. */
export function readNamespaceNames(sourceFile: ts.SourceFile): Set<string> {
  const names = new Set<string>();
  for (const statement of sourceFile.statements) {
    if (!ts.isImportDeclaration(statement)) continue;
    const bindings = statement.importClause?.namedBindings;
    if (bindings && ts.isNamespaceImport(bindings)) names.add(bindings.name.text);
  }
  return names;
}

/** Prints a type node without namespace prefixes (`_angular_core.TemplateRef` gives `TemplateRef`). */
export function printType(node: ts.TypeNode | undefined, namespaces: Set<string>): string | undefined {
  if (!node) return undefined;
  let text = node.getText().replace(/\s+/g, ' ').replace(/import\(["'][^"']+["']\)\./g, '').trim();
  for (const name of namespaces) {
    text = text.replace(new RegExp(`\\b${escapeRegExp(name)}\\.`, 'g'), '');
  }
  return text;
}

/** Reads the input type of a property or setter. */
export function readInputType(member: ts.ClassElement, namespaces: Set<string>): InputType {
  const typeNode = readMemberTypeNode(member);
  const wrapper = readWrapperName(typeNode);
  const args = readTypeArguments(typeNode);
  if (wrapper === 'ModelSignal') return { api: 'model', type: printType(args[0], namespaces) };
  if (wrapper === 'InputSignalWithTransform') {
    const writeType = printType(args[1], namespaces);
    const useWriteType = writeType !== undefined && !/^(unknown|any)$/.test(writeType);
    return { api: 'signal', type: useWriteType ? writeType : printType(args[0], namespaces) };
  }
  if (SIGNAL_INPUTS.has(wrapper)) return { api: 'signal', type: printType(args[0], namespaces) };
  return { api: 'decorator', type: printType(typeNode, namespaces) };
}

/** Reads the emitted type of an output property. */
export function readOutputType(member: ts.ClassElement, namespaces: Set<string>): { type?: string; fromModel: boolean } {
  const typeNode = readMemberTypeNode(member);
  const wrapper = readWrapperName(typeNode);
  const first = readTypeArguments(typeNode)[0];
  if (wrapper === 'ModelSignal') return { type: printType(first, namespaces), fromModel: true };
  if (OUTPUT_WRAPPERS.has(wrapper)) return { type: printType(first, namespaces), fromModel: false };
  return { type: printType(typeNode, namespaces), fromModel: false };
}

/** Returns the type node of a property, a getter or the parameter of a setter. */
export function readMemberTypeNode(member: ts.ClassElement): ts.TypeNode | undefined {
  if (ts.isPropertyDeclaration(member)) return member.type;
  if (ts.isSetAccessorDeclaration(member)) return member.parameters[0]?.type;
  if (ts.isGetAccessorDeclaration(member)) return member.type;
  return undefined;
}

/** Returns `InputSignal` for `InputSignal<T>`, `i0.InputSignal<T>` and `import("@angular/core").InputSignal<T>`. */
function readWrapperName(typeNode: ts.TypeNode | undefined): string {
  if (!typeNode) return '';
  if (ts.isTypeReferenceNode(typeNode)) {
    const name = typeNode.typeName;
    return ts.isIdentifier(name) ? name.text : name.right.text;
  }
  if (ts.isImportTypeNode(typeNode) && typeNode.qualifier) {
    const name = typeNode.qualifier;
    return ts.isIdentifier(name) ? name.text : name.right.text;
  }
  return '';
}

function readTypeArguments(typeNode: ts.TypeNode | undefined): readonly ts.TypeNode[] {
  if (typeNode && (ts.isTypeReferenceNode(typeNode) || ts.isImportTypeNode(typeNode))) return typeNode.typeArguments ?? [];
  return [];
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
