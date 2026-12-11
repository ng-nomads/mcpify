/**
 * Parses TypeScript and JavaScript text into a syntax tree.
 * This only parses. It never runs the code.
 */
import ts from 'typescript';

/** Parses a `.ts`, `.d.ts`, `.mjs` or `.js` file. */
export function parseSource(fileName: string, text: string): ts.SourceFile {
  const kind = /\.(m|c)?js$/.test(fileName) ? ts.ScriptKind.JS : ts.ScriptKind.TS;
  return ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, true, kind);
}

/** Returns the text of a property name (identifier, string or number). */
export function readPropertyName(name: ts.PropertyName | undefined): string | undefined {
  if (!name) return undefined;
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name)) return name.text;
  if (ts.isPrivateIdentifier(name)) return name.text;
  if (ts.isNoSubstitutionTemplateLiteral(name)) return name.text;
  return undefined;
}

/** Removes `as`, `satisfies`, `!` and parentheses around an expression. */
export function unwrapExpression(node: ts.Expression): ts.Expression {
  let current = node;
  while (
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isParenthesizedExpression(current) ||
    ts.isNonNullExpression(current) ||
    ts.isTypeAssertionExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

/** Returns the property of an object literal with the given name. */
export function findProperty(
  objectLiteral: ts.ObjectLiteralExpression,
  name: string,
): ts.Expression | undefined {
  for (const property of objectLiteral.properties) {
    if (ts.isPropertyAssignment(property) && readPropertyName(property.name) === name) {
      return property.initializer;
    }
    if (ts.isShorthandPropertyAssignment(property) && property.name.text === name) {
      return property.name;
    }
  }
  return undefined;
}

/** Returns the string value of a string literal or a template without `${}`. */
export function readStringLiteral(node: ts.Node | undefined): string | undefined {
  if (!node) return undefined;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  return undefined;
}

/** Returns the called name of a call: `input`, `input.required`, `i0.ɵɵngDeclareComponent`. */
export function readCalleeName(call: ts.CallExpression): string {
  return readAccessChain(call.expression);
}

/** Returns `a.b.c` for a property access chain, or '' when it is not one. */
export function readAccessChain(node: ts.Expression): string {
  if (ts.isIdentifier(node)) return node.text;
  if (ts.isPropertyAccessExpression(node)) {
    const left = readAccessChain(node.expression);
    return left ? `${left}.${node.name.text}` : '';
  }
  return '';
}

/** Returns the text of a node without leading comments. */
export function readNodeText(node: ts.Node): string {
  return node.getText().trim();
}

/** Returns the top-level variable declarations of a file by name. */
export function collectVariables(sourceFile: ts.SourceFile): Map<string, ts.Expression> {
  const variables = new Map<string, ts.Expression>();
  for (const statement of sourceFile.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && declaration.initializer) {
        variables.set(declaration.name.text, declaration.initializer);
      }
    }
  }
  return variables;
}
