/**
 * Writes the API of one item as compact markdown text for an assistant.
 */
import { isExampleOf, readItemId } from '../../model/item-id.js';
import { COMPUTED_DEFAULT, COMPUTED_DEFAULT_NOTE, NO_SELECTOR_TEXT, type ApiItem, type InputMember, type LibraryModel, type OutputMember } from '../../model/library-model.js';
import { summarize } from '../../shared/text/clean-text.js';
import { findOwnerModule } from '../../usage/write-usage.js';
import { writeSignals, writeTemplateSlots } from './format-template-slots.js';

/** `short` gives one line per member; `full` gives all text and the methods. */
export type Detail = 'short' | 'full';

/** Writes one item. */
export function formatItem(model: LibraryModel, apiItem: ApiItem, detail: Detail): string {
  const lines = [`# ${apiItem.name} (${apiItem.kind})`, '', ...writeHeader(model, apiItem)];
  if (apiItem.description) lines.push('', detail === 'full' ? apiItem.description : summarize(apiItem.description, 400));
  if (apiItem.signature) lines.push('', '```ts', apiItem.signature, '```');
  if (apiItem.inputs.length > 0) lines.push('', '## Inputs', ...apiItem.inputs.map((input) => writeInput(input, detail)));
  if (apiItem.outputs.length > 0) lines.push('', '## Outputs', ...apiItem.outputs.map((output) => writeOutput(output, detail)));
  if (apiItem.slots.length > 0) {
    lines.push('', '## Content slots (ng-content)');
    for (const slot of apiItem.slots) lines.push(`- \`${slot.selector === '*' ? 'default slot' : slot.selector}\`${slot.description ? `: ${slot.description}` : ''}`);
  }
  lines.push(...writeTemplateSlots(model, apiItem, detail), ...writeSignals(apiItem, detail));
  if (apiItem.exports?.length) lines.push('', `## Exports`, apiItem.exports.join(', '));
  const showMethods = detail === 'full' || apiItem.kind === 'service' || apiItem.kind === 'class';
  if (showMethods && apiItem.methods.length > 0) {
    lines.push('', '## Methods');
    for (const method of apiItem.methods) {
      const text = method.description ? (detail === 'full' ? method.description : summarize(method.description)) : '';
      lines.push(`- \`${method.signature}\`${text ? `: ${text}` : ''}`);
    }
  }
  lines.push('', ...writeFooter(model, apiItem));
  return lines.join('\n');
}

/** Writes one line for a list of items. */
export function formatItemLine(apiItem: ApiItem): string {
  const selectorText = apiItem.selector ? ` \`${apiItem.selector}\`` : apiItem.pipeName ? ` \`| ${apiItem.pipeName}\`` : hasNoSelector(apiItem) ? ' (no selector)' : '';
  const summary = summarize(apiItem.description, 120);
  return `- ${apiItem.name} (${apiItem.kind})${selectorText} from '${apiItem.importPath ?? ''}'${summary ? `: ${summary}` : ''}${apiItem.deprecated ? ' [deprecated]' : ''}`;
}

function writeHeader(model: LibraryModel, apiItem: ApiItem): string[] {
  const importPath = apiItem.importPath ?? model.name;
  const lines = [`Import: \`import { ${apiItem.name} } from '${importPath}';\``];
  const owner = findOwnerModule(model, apiItem);
  if (owner && apiItem.kind !== 'ngmodule') lines.push(`Not standalone: import ${owner.name} from '${owner.importPath ?? importPath}'.`);
  const facts = [
    apiItem.selector ? `Selector: \`${apiItem.selector}\`` : hasNoSelector(apiItem) ? `Selector: ${NO_SELECTOR_TEXT}` : '',
    apiItem.pipeName ? `Pipe name: \`${apiItem.pipeName}\`` : '',
    apiItem.exportAs?.length ? `exportAs: ${apiItem.exportAs.join(', ')}` : '',
    apiItem.standalone !== undefined ? `Standalone: ${apiItem.standalone ? 'yes' : 'no'}` : '',
    apiItem.abstract ? 'Abstract class' : '',
    apiItem.extends ? `Extends: ${apiItem.extends}` : '',
  ].filter(Boolean);
  if (facts.length > 0) lines.push(facts.join(' · '));
  if (apiItem.deprecated) lines.push(`Deprecated: ${apiItem.deprecated}`);
  return lines;
}

/** A component or directive without a selector (a base class, or a dialog or route component). */
function hasNoSelector(apiItem: ApiItem): boolean {
  return (apiItem.kind === 'component' || apiItem.kind === 'directive') && !apiItem.selector;
}

function writeInput(input: InputMember, detail: Detail): string {
  const parts = [`- \`${input.name}\``];
  if (input.type) parts.push(`: \`${input.type}\``);
  if (input.defaultValue === COMPUTED_DEFAULT) parts.push(` = computed (${COMPUTED_DEFAULT_NOTE})`);
  else if (input.defaultValue !== undefined) parts.push(` = \`${input.defaultValue}\``);
  const flags = [input.required ? 'required' : '', input.api === 'model' ? 'model, two-way' : input.api ?? '', input.deprecated ? 'deprecated' : ''].filter(Boolean);
  if (flags.length > 0) parts.push(` (${flags.join(', ')})`);
  if (input.property && input.property !== input.name && detail === 'full') parts.push(` [property \`${input.property}\`]`);
  const text = detail === 'full' ? input.description : summarize(input.description);
  if (text) parts.push(`: ${text}`);
  return parts.join('');
}

function writeOutput(output: OutputMember, detail: Detail): string {
  const parts = [`- \`(${output.name})\``];
  if (output.type) parts.push(`: \`${output.type}\``);
  if (output.fromModel) parts.push(' (from model)');
  const text = detail === 'full' ? output.description : summarize(output.description);
  if (text) parts.push(`: ${text}`);
  return parts.join('');
}

function writeFooter(model: LibraryModel, apiItem: ApiItem): string[] {
  const examples = model.examples.filter((example) => isExampleOf(example, apiItem)).length;
  const pages = model.pages.filter((page) => page.itemName === apiItem.name).map((page) => page.id);
  const lines = [`Sources: ${apiItem.sources.join(', ')}.`];
  const sameName = model.items.filter((other) => other !== apiItem && other.name === apiItem.name).map((other) => readItemId(model, other));
  if (sameName.length > 0) lines.push(`Other items with this name: ${sameName.join(', ')}.`);
  if (examples > 0) lines.push(`Examples: ${examples} (use get_examples).`);
  if (pages.length > 0) lines.push(`Docs pages: ${pages.join(', ')} (use get_docs).`);
  return lines;
}
