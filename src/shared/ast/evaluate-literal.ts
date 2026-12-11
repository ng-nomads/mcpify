/**
 * Turns a literal expression (from a stories file or a partial declaration)
 * into a plain value, without running it. Parts that are not literals become
 * markers: `{ $ref: 'Name' }` for a name and `{ $code: '...' }` for other code.
 */
import ts from 'typescript';
import { readPropertyName, unwrapExpression } from './parse-source.js';

/** A name that the evaluator cannot resolve. */
export interface ReferenceMarker {
  $ref: string;
}

/** Code that the evaluator does not evaluate (functions, calls). */
export interface CodeMarker {
  $code: string;
}

/** Finds the expression of a top-level name, so `...Default.args` can resolve. */
export type NameResolver = (name: string) => ts.Expression | undefined;

const MAX_DEPTH = 12;
const MAX_CODE_LENGTH = 2000;

/** Evaluates a literal expression. */
export function evaluateLiteral(node: ts.Expression, resolveName?: NameResolver, depth = 0): unknown {
  if (depth > MAX_DEPTH) return { $code: '…' } satisfies CodeMarker;
  const expression = unwrapExpression(node);
  if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) return expression.text;
  if (ts.isTemplateExpression(expression)) return expression.getText().slice(1, -1);
  if (ts.isNumericLiteral(expression)) return Number(expression.text);
  if (expression.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (expression.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (expression.kind === ts.SyntaxKind.NullKeyword) return null;
  if (ts.isPrefixUnaryExpression(expression) && ts.isNumericLiteral(expression.operand)) {
    const value = Number(expression.operand.text);
    return expression.operator === ts.SyntaxKind.MinusToken ? -value : value;
  }
  if (ts.isArrayLiteralExpression(expression)) {
    return expression.elements.map((element) => evaluateLiteral(element, resolveName, depth + 1));
  }
  if (ts.isObjectLiteralExpression(expression)) return evaluateObject(expression, resolveName, depth);
  if (ts.isIdentifier(expression)) return evaluateName(expression.text, resolveName, depth);
  if (ts.isPropertyAccessExpression(expression)) return evaluateAccess(expression, resolveName, depth);
  return toCodeMarker(expression);
}

/** Returns true when a value is a `$code` marker. */
export function isCodeMarker(value: unknown): value is CodeMarker {
  return typeof value === 'object' && value !== null && '$code' in value;
}

/** Returns true when a value is a `$ref` marker. */
export function isReferenceMarker(value: unknown): value is ReferenceMarker {
  return typeof value === 'object' && value !== null && '$ref' in value;
}

/** Returns true when a value is a plain object (not a marker, not an array). */
export function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    !isCodeMarker(value) &&
    !isReferenceMarker(value)
  );
}

function evaluateObject(
  objectLiteral: ts.ObjectLiteralExpression,
  resolveName: NameResolver | undefined,
  depth: number,
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const property of objectLiteral.properties) {
    if (ts.isSpreadAssignment(property)) {
      const spread = evaluateLiteral(property.expression, resolveName, depth + 1);
      if (isPlainRecord(spread)) Object.assign(result, spread);
      continue;
    }
    if (ts.isPropertyAssignment(property)) {
      const name = readPropertyName(property.name);
      if (name !== undefined) result[name] = evaluateLiteral(property.initializer, resolveName, depth + 1);
      continue;
    }
    if (ts.isShorthandPropertyAssignment(property)) {
      result[property.name.text] = evaluateName(property.name.text, resolveName, depth);
      continue;
    }
    if (ts.isMethodDeclaration(property)) {
      const name = readPropertyName(property.name);
      if (name !== undefined) result[name] = toCodeMarker(property);
    }
  }
  return result;
}

function evaluateName(name: string, resolveName: NameResolver | undefined, depth: number): unknown {
  if (name === 'undefined') return undefined;
  const target = resolveName?.(name);
  if (!target) return { $ref: name } satisfies ReferenceMarker;
  return evaluateLiteral(target, resolveName, depth + 1);
}

function evaluateAccess(
  access: ts.PropertyAccessExpression,
  resolveName: NameResolver | undefined,
  depth: number,
): unknown {
  const owner = evaluateLiteral(access.expression, resolveName, depth + 1);
  if (isPlainRecord(owner) && access.name.text in owner) return owner[access.name.text];
  return { $ref: access.getText() } satisfies ReferenceMarker;
}

function toCodeMarker(node: ts.Node): CodeMarker {
  const text = node.getText();
  return { $code: text.length > MAX_CODE_LENGTH ? `${text.slice(0, MAX_CODE_LENGTH)}…` : text };
}
