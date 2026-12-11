/**
 * Reads one story export of a CSF file: a CSF3 object (`{ args, render }`)
 * or a CSF2 story (`Template.bind({})` with `Story.args = {...}` later).
 */
import ts from 'typescript';
import { unwrapExpression } from '../../../shared/ast/parse-source.js';
import { evaluateLiteral, isPlainRecord, type NameResolver } from '../../../shared/ast/evaluate-literal.js';

/** One story. */
export interface CsfStory {
  exportName: string;
  name?: string;
  args: Record<string, unknown>;
  template?: string;
  /** `parameters.docs.source.code`. */
  sourceCode?: string;
  description?: string;
}

/** Reads a story export. Returns undefined when the export is not a story. */
export function readStoryParts(
  sourceFile: ts.SourceFile,
  exportName: string,
  initializer: ts.Expression,
  resolveName: NameResolver,
): CsfStory | undefined {
  const expression = unwrapExpression(initializer);
  if (ts.isObjectLiteralExpression(expression)) return readObjectStory(exportName, expression, resolveName);
  if (isBindCall(expression)) {
    const story = readBoundStory(sourceFile, exportName, resolveName);
    const target = readBindTarget(expression as ts.CallExpression, resolveName);
    story.template ??= target ? findTemplateString(target) : undefined;
    return story;
  }
  return undefined;
}

function readObjectStory(exportName: string, node: ts.ObjectLiteralExpression, resolveName: NameResolver): CsfStory {
  const value = evaluateLiteral(node, resolveName);
  const story = isPlainRecord(value) ? value : {};
  return {
    exportName,
    name: typeof story['name'] === 'string' ? story['name'] : undefined,
    args: isPlainRecord(story['args']) ? story['args'] : {},
    template: findRenderTemplate(node),
    sourceCode: readSourceCode(story),
    description: readDocsDescription(story, 'story'),
  };
}

function readBoundStory(sourceFile: ts.SourceFile, exportName: string, resolveName: NameResolver): CsfStory {
  const story: CsfStory = { exportName, args: {} };
  for (const statement of sourceFile.statements) {
    if (!ts.isExpressionStatement(statement) || !ts.isBinaryExpression(statement.expression)) continue;
    const { left, right } = statement.expression;
    if (!ts.isPropertyAccessExpression(left) || !ts.isIdentifier(left.expression) || left.expression.text !== exportName) continue;
    const value = evaluateLiteral(right, resolveName);
    if (left.name.text === 'args' && isPlainRecord(value)) story.args = value;
    if ((left.name.text === 'storyName' || left.name.text === 'name') && typeof value === 'string') story.name = value;
    if (left.name.text === 'parameters' && isPlainRecord(value)) {
      story.sourceCode = readSourceCode({ parameters: value });
      story.description = readDocsDescription({ parameters: value }, 'story');
    }
  }
  return story;
}

function readSourceCode(story: Record<string, unknown>): string | undefined {
  const parameters = story['parameters'];
  if (!isPlainRecord(parameters) || !isPlainRecord(parameters['docs'])) return undefined;
  const source = parameters['docs']['source'];
  if (!isPlainRecord(source)) return undefined;
  return typeof source['code'] === 'string' ? source['code'] : undefined;
}

/** Returns the function that `Template.bind({})` binds, so its template can be read. */
function readBindTarget(call: ts.CallExpression, resolveName: NameResolver): ts.Expression | undefined {
  const access = call.expression as ts.PropertyAccessExpression;
  return ts.isIdentifier(access.expression) ? resolveName(access.expression.text) : undefined;
}

function isBindCall(expression: ts.Expression): boolean {
  return (
    ts.isCallExpression(expression) &&
    ts.isPropertyAccessExpression(expression.expression) &&
    expression.expression.name.text === 'bind'
  );
}

/** Returns `parameters.docs.description.<field>` of a meta or story object. */
export function readDocsDescription(target: Record<string, unknown>, field: 'component' | 'story'): string | undefined {
  const parameters = target['parameters'];
  if (!isPlainRecord(parameters) || !isPlainRecord(parameters['docs'])) return undefined;
  const description = parameters['docs']['description'];
  if (!isPlainRecord(description)) return undefined;
  const value = description[field];
  return typeof value === 'string' ? value : undefined;
}

/** Finds the first `template:` string inside a `render` function of an object. */
export function findRenderTemplate(node: ts.Expression): string | undefined {
  const objectLiteral = unwrapExpression(node);
  if (!ts.isObjectLiteralExpression(objectLiteral)) return undefined;
  for (const property of objectLiteral.properties) {
    const name = property.name && ts.isIdentifier(property.name) ? property.name.text : undefined;
    if (name === 'render') return findTemplateString(property);
  }
  return undefined;
}

function findTemplateString(node: ts.Node): string | undefined {
  let found: string | undefined;
  const visit = (child: ts.Node): void => {
    if (found !== undefined) return;
    if (ts.isPropertyAssignment(child) && ts.isIdentifier(child.name) && child.name.text === 'template') {
      const value = unwrapExpression(child.initializer);
      if (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value)) found = value.text;
      if (ts.isTemplateExpression(value)) found = value.getText().slice(1, -1);
      return;
    }
    ts.forEachChild(child, visit);
  };
  visit(node);
  return found;
}
