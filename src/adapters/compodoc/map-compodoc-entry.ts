/**
 * Maps one entry of a Compodoc `documentation.json` (component, directive,
 * pipe, injectable or module) to a partial item.
 */
import { PLACEHOLDER_SELECTOR, type MethodMember } from '../../model/library-model.js';
import type { PartialExample, PartialInput, PartialItem, PartialOutput } from '../../model/source-result.js';
import { toPlainText } from '../../shared/text/strip-html.js';

/** The fields of a Compodoc entry that mcpify reads. */
export interface CompodocEntry {
  name?: string;
  selector?: string;
  ngname?: string;
  exportAs?: string;
  standalone?: boolean;
  description?: string;
  rawdescription?: string;
  deprecated?: boolean;
  deprecationMessage?: string;
  inputsClass?: CompodocMember[];
  outputsClass?: CompodocMember[];
  methodsClass?: CompodocMember[];
  jsdoctags?: CompodocTag[];
}

/** One member (input, output or method). */
export interface CompodocMember {
  name?: string;
  type?: string;
  defaultValue?: string;
  description?: string;
  rawdescription?: string;
  optional?: boolean;
  required?: boolean;
  args?: Array<{ name?: string; type?: string; optional?: boolean }>;
  returnType?: string;
  modifierKind?: number[];
}

interface CompodocTag {
  tagName?: { text?: string };
  comment?: string;
}

/** TypeScript `SyntaxKind` values for `private` and `protected` (Compodoc writes them). */
const HIDDEN_MODIFIERS = new Set([123, 124]);

/** Maps a Compodoc entry of a known kind. */
export function mapCompodocEntry(entry: CompodocEntry, kind: NonNullable<PartialItem['kind']>): PartialItem | undefined {
  if (!entry.name) return undefined;
  return {
    name: entry.name,
    kind,
    selector: readSelector(entry.selector),
    pipeName: entry.ngname,
    exportAs: entry.exportAs ? entry.exportAs.split(',').map((name) => name.trim()) : undefined,
    standalone: entry.standalone,
    description: readDescription(entry),
    deprecated: entry.deprecated ? entry.deprecationMessage || 'Deprecated.' : undefined,
    inputs: (entry.inputsClass ?? []).map(toInput).filter((input): input is PartialInput => input !== undefined),
    outputs: (entry.outputsClass ?? []).map(toOutput).filter((output): output is PartialOutput => output !== undefined),
    methods: kind === 'service' ? readMethods(entry.methodsClass ?? []) : undefined,
  };
}

/** Returns the `@example` tags of an entry as examples. */
export function readCompodocExamples(entry: CompodocEntry): PartialExample[] {
  const examples: PartialExample[] = [];
  for (const tag of entry.jsdoctags ?? []) {
    if (tag.tagName?.text !== 'example' || !tag.comment) continue;
    const code = toPlainText(tag.comment) ?? '';
    const isTemplate = /^\s*</.test(code);
    examples.push({
      id: `${entry.name}-compodoc-${examples.length + 1}`.toLowerCase(),
      title: `${entry.name} example ${examples.length + 1}`,
      itemName: entry.name,
      html: isTemplate ? code : undefined,
      ts: isTemplate ? undefined : code,
      source: 'compodoc',
    });
  }
  return examples;
}

function readSelector(selector: string | undefined): string | undefined {
  const trimmed = selector?.trim();
  return trimmed && trimmed !== PLACEHOLDER_SELECTOR ? trimmed : undefined;
}

function readDescription(entry: { rawdescription?: string; description?: string }): string | undefined {
  return toPlainText(entry.rawdescription) ?? toPlainText(entry.description);
}

function toInput(member: CompodocMember): PartialInput | undefined {
  if (!member.name) return undefined;
  return {
    name: member.name,
    type: unwrapSignalType(member.type),
    defaultValue: member.defaultValue,
    required: member.required || undefined,
    description: readDescription(member),
  };
}

function toOutput(member: CompodocMember): PartialOutput | undefined {
  if (!member.name) return undefined;
  return { name: member.name, type: unwrapSignalType(member.type), description: readDescription(member) };
}

function readMethods(members: CompodocMember[]): MethodMember[] {
  return members
    .filter((member) => member.name && !member.name.startsWith('_') && !member.modifierKind?.some((kind) => HIDDEN_MODIFIERS.has(kind)))
    .map((member) => {
      const parameters = (member.args ?? []).map((arg) => `${arg.name}${arg.optional ? '?' : ''}: ${arg.type ?? 'unknown'}`);
      return {
        name: member.name!,
        signature: `${member.name}(${parameters.join(', ')}): ${member.returnType || 'void'}`,
        description: readDescription(member),
      };
    });
}

/** `InputSignal<string>` and `EventEmitter<string>` give `string`. */
function unwrapSignalType(type: string | undefined): string | undefined {
  if (!type) return undefined;
  const match = /^(?:InputSignal|ModelSignal|InputSignalWithTransform|EventEmitter|OutputEmitterRef)<(.+)>$/.exec(type.trim());
  if (!match) return type;
  return match[1]!.split(/,(?![^<]*>)/)[0]!.trim();
}
