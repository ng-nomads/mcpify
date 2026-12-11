/**
 * Reads a Component Story Format file (`*.stories.ts`) as syntax:
 * the meta (title, component, args, argTypes, docs description) and each
 * story (name, args, template, source code, description). Nothing runs.
 */
import ts from 'typescript';
import { collectVariables, parseSource, unwrapExpression } from '../../../shared/ast/parse-source.js';
import { evaluateLiteral, isPlainRecord, isReferenceMarker, type NameResolver } from '../../../shared/ast/evaluate-literal.js';
import { readJsDoc } from '../../../shared/ast/read-js-doc.js';
import { toTitle } from '../../../shared/text/clean-text.js';
import { findRenderTemplate, readDocsDescription, readStoryParts, type CsfStory } from './read-story-parts.js';

/** The parts of one stories file. */
export interface CsfFile {
  file: string;
  title?: string;
  /** The class name in `component: ButtonComponent`. */
  componentName?: string;
  description?: string;
  args: Record<string, unknown>;
  argTypes: Record<string, unknown>;
  stories: CsfStory[];
}

/** Reads one stories file. Returns undefined when it has no default export. */
export function readCsfFile(file: string, text: string): CsfFile | undefined {
  const sourceFile = parseSource(file, text);
  const variables = collectVariables(sourceFile);
  const resolveName: NameResolver = (name) => variables.get(name);
  const metaNode = findDefaultExport(sourceFile, variables);
  if (!metaNode) return undefined;
  const meta = evaluateLiteral(metaNode.expression, resolveName);
  if (!isPlainRecord(meta)) return undefined;
  const csf: CsfFile = {
    file,
    title: typeof meta['title'] === 'string' ? meta['title'] : undefined,
    componentName: isReferenceMarker(meta['component']) ? meta['component'].$ref : undefined,
    description: readDocsDescription(meta, 'component') ?? metaNode.description,
    args: isPlainRecord(meta['args']) ? meta['args'] : {},
    argTypes: isPlainRecord(meta['argTypes']) ? meta['argTypes'] : {},
    stories: [],
  };
  const metaRender = findRenderTemplate(metaNode.expression);
  csf.stories = readStoryExports(sourceFile, resolveName, metaRender);
  return csf;
}

function findDefaultExport(
  sourceFile: ts.SourceFile,
  variables: Map<string, ts.Expression>,
): { expression: ts.Expression; description?: string } | undefined {
  for (const statement of sourceFile.statements) {
    if (!ts.isExportAssignment(statement) || statement.isExportEquals) continue;
    const expression = unwrapExpression(statement.expression);
    if (ts.isIdentifier(expression)) {
      const target = variables.get(expression.text);
      const declaration = findVariableStatement(sourceFile, expression.text);
      if (target) return { expression: target, description: declaration ? readJsDoc(declaration).description : undefined };
    }
    return { expression: statement.expression, description: readJsDoc(statement).description };
  }
  return undefined;
}

function readStoryExports(sourceFile: ts.SourceFile, resolveName: NameResolver, metaRender?: string): CsfStory[] {
  const stories: CsfStory[] = [];
  for (const statement of sourceFile.statements) {
    if (!ts.isVariableStatement(statement) || !hasExportModifier(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (!ts.isIdentifier(declaration.name) || !declaration.initializer) continue;
      const exportName = declaration.name.text;
      const story = readStoryParts(sourceFile, exportName, declaration.initializer, resolveName);
      if (!story) continue;
      story.description ??= readJsDoc(statement).description;
      story.template ??= metaRender;
      story.name ??= toTitle(exportName);
      stories.push(story);
    }
  }
  return stories;
}

function findVariableStatement(sourceFile: ts.SourceFile, name: string): ts.VariableStatement | undefined {
  return sourceFile.statements.find(
    (statement): statement is ts.VariableStatement =>
      ts.isVariableStatement(statement) &&
      statement.declarationList.declarations.some((declaration) => ts.isIdentifier(declaration.name) && declaration.name.text === name),
  );
}

function hasExportModifier(statement: ts.VariableStatement): boolean {
  return statement.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) ?? false;
}
