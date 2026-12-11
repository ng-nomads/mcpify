/**
 * Reads facts about the classes of one FESM file (`.mjs`) as syntax:
 * input defaults (`input('line')`, `model(false)`, field values) and the
 * partial declaration (`ɵɵngDeclareComponent({...})`) with its template.
 * Nothing in the file runs.
 */
import ts from 'typescript';
import { readCalleeName, readPropertyName } from '../../../shared/ast/parse-source.js';
import { evaluateLiteral, isPlainRecord } from '../../../shared/ast/evaluate-literal.js';
import { truncateText } from '../../../shared/text/clean-text.js';

/** The facts of one class. */
export interface ClassFacts {
  /** Class property to default value text. */
  defaults: Map<string, string>;
  /** The object passed to `ɵɵngDeclareComponent`, `ɵɵngDeclareDirective` or `ɵɵngDeclarePipe`. */
  declaration?: Record<string, unknown>;
  declarationKind?: 'component' | 'directive' | 'pipe';
}

const MAX_DEFAULT_LENGTH = 120;
const SIGNAL_FACTORIES = new Set(['input', 'model']);
const NOT_A_DEFAULT = /^(output|outputFromObservable|inject|signal|computed|effect|viewChild|viewChildren|contentChild|contentChildren|linkedSignal|resource)\b|^new EventEmitter\b|^new Subject\b/;

/** Reads every class in a FESM file. The key is the public class name. */
export function readClassFacts(sourceFile: ts.SourceFile): Map<string, ClassFacts> {
  const exportNames = readExportNames(sourceFile);
  const facts = new Map<string, ClassFacts>();
  const visit = (node: ts.Node): void => {
    if ((ts.isClassDeclaration(node) || ts.isClassExpression(node)) && node.name) {
      const localName = node.name.text;
      const name = exportNames.get(localName) ?? localName.replace(/\$\d+$/, '');
      if (!facts.has(name)) facts.set(name, readClass(node));
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return facts;
}

function readClass(node: ts.ClassLikeDeclaration): ClassFacts {
  const facts: ClassFacts = { defaults: new Map() };
  for (const member of node.members) {
    if (ts.isPropertyDeclaration(member) && member.initializer) {
      readAssignment(readPropertyName(member.name), member.initializer, facts);
    } else if (ts.isConstructorDeclaration(member) || ts.isClassStaticBlockDeclaration(member)) {
      for (const statement of member.body?.statements ?? []) readThisAssignment(statement, facts);
    }
  }
  return facts;
}

function readThisAssignment(statement: ts.Statement, facts: ClassFacts): void {
  if (!ts.isExpressionStatement(statement) || !ts.isBinaryExpression(statement.expression)) return;
  const { left, right, operatorToken } = statement.expression;
  if (operatorToken.kind !== ts.SyntaxKind.EqualsToken) return;
  if (!ts.isPropertyAccessExpression(left) || left.expression.kind !== ts.SyntaxKind.ThisKeyword) return;
  readAssignment(left.name.text, right, facts);
}

function readAssignment(name: string | undefined, value: ts.Expression, facts: ClassFacts): void {
  if (!name) return;
  if (ts.isCallExpression(value)) {
    const callee = readCalleeName(value).split('.').filter((part) => !/^i\d+$|^core$/.test(part));
    const last = callee[callee.length - 1] ?? '';
    if (last.startsWith('ɵɵngDeclare')) return readDeclareCall(last, value, facts);
    const factory = callee[0] ?? '';
    if (SIGNAL_FACTORIES.has(factory)) {
      if (last === 'required') return;
      const first = value.arguments[0];
      if (first && first.getText() !== 'undefined') facts.defaults.set(name, toDefaultText(first));
      return;
    }
  }
  const text = value.getText();
  if (!name.startsWith('ɵ') && !NOT_A_DEFAULT.test(text)) facts.defaults.set(name, toDefaultText(value));
}

function readDeclareCall(callee: string, call: ts.CallExpression, facts: ClassFacts): void {
  const kinds: Record<string, ClassFacts['declarationKind']> = {
    ɵɵngDeclareComponent: 'component',
    ɵɵngDeclareDirective: 'directive',
    ɵɵngDeclarePipe: 'pipe',
  };
  const kind = kinds[callee];
  const argument = call.arguments[0];
  if (!kind || !argument) return;
  const value = evaluateLiteral(argument);
  if (isPlainRecord(value)) {
    facts.declaration = value;
    facts.declarationKind = kind;
  }
}

function readExportNames(sourceFile: ts.SourceFile): Map<string, string> {
  const names = new Map<string, string>();
  for (const statement of sourceFile.statements) {
    if (!ts.isExportDeclaration(statement) || !statement.exportClause || !ts.isNamedExports(statement.exportClause)) continue;
    for (const element of statement.exportClause.elements) {
      if (element.propertyName) names.set(element.propertyName.getText(), element.name.getText());
    }
  }
  return names;
}

function toDefaultText(node: ts.Expression): string {
  return truncateText(node.getText().replace(/\s+/g, ' '), MAX_DEFAULT_LENGTH);
}
