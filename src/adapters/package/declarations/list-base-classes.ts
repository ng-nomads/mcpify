/**
 * Follows `extends`. Angular writes only the own inputs and outputs of a class into its declaration,
 * so the members of the base classes must be added. A base class does not have to be exported.
 * A base class of another package is not found, because only the files of this package are loaded.
 */
import ts from 'typescript';

/** Returns the base classes, from the nearest to the farthest. */
export function listBaseClasses(node: ts.ClassDeclaration, checker: ts.TypeChecker): ts.ClassDeclaration[] {
  const bases: ts.ClassDeclaration[] = [];
  let base = findBaseClass(node, checker);
  while (base && base !== node && !bases.includes(base)) {
    bases.push(base);
    base = findBaseClass(base, checker);
  }
  return bases;
}

function findBaseClass(node: ts.ClassDeclaration, checker: ts.TypeChecker): ts.ClassDeclaration | undefined {
  const clause = node.heritageClauses?.find((heritage) => heritage.token === ts.SyntaxKind.ExtendsKeyword);
  const expression = clause?.types[0]?.expression;
  const symbol = expression && checker.getSymbolAtLocation(expression);
  if (!symbol) return undefined;
  const target = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  return target.declarations?.find(ts.isClassDeclaration);
}

/** The class name as the module files use it: the bundler adds `$1` to a name that is there two times. */
export const readClassName = (node: ts.ClassDeclaration): string => node.name?.text.replace(/\$\d+$/, '') ?? '';
