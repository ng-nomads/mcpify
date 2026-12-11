/**
 * Command `inspect`: prints what each source found, for debugging and tests.
 */
import { collectLibrary } from '../collect/collect-library.js';
import type { LibraryModel } from '../model/library-model.js';
import type { CliOptions } from './read-cli-options.js';
import { readLibraryTargets } from './read-library-targets.js';

/** Prints the report of each library. Returns the text. */
export function runInspect(options: CliOptions): string {
  const models: LibraryModel[] = readLibraryTargets(options).map((target) =>
    collectLibrary({ packageName: target.packageName, packageFolder: target.packageFolder, root: options.root, docsDirs: target.docsDirs }),
  );
  if (options.isJson) return JSON.stringify(models.length === 1 ? models[0] : models, null, 2);
  return models.map(formatReport).join('\n\n');
}

/** Writes the human-readable report of one library. */
export function formatReport(model: LibraryModel): string {
  const counts = new Map<string, number>();
  for (const apiItem of model.items) counts.set(apiItem.kind, (counts.get(apiItem.kind) ?? 0) + 1);
  const lines = [
    `${model.name} ${model.version ?? ''}`.trim(),
    `  entry points: ${model.entryPoints.map((entry) => entry.importPath).join(', ') || 'none'}`,
    `  items: ${[...counts].map(([kind, count]) => `${kind} ${count}`).join(', ') || 'none'}`,
    `  examples: ${model.examples.length}, pages: ${model.pages.length}`,
    '  sources:',
  ];
  for (const report of model.sources) {
    const found = report.found ? 'found' : 'not found';
    const counts = Object.entries(report.counts).filter(([, value]) => value > 0).map(([key, value]) => `${key}=${value}`);
    lines.push(`    ${report.source.padEnd(9)} ${found}${counts.length > 0 ? `  ${counts.join(' ')}` : ''}`);
    for (const location of report.locations.slice(0, 3)) lines.push(`      at ${location}`);
    if (report.locations.length > 3) lines.push(`      (+${report.locations.length - 3} more files)`);
    for (const note of report.notes) lines.push(`      note: ${note}`);
  }
  const angularItems = model.items.filter((apiItem) => apiItem.kind === 'component' || apiItem.kind === 'directive' || apiItem.kind === 'pipe');
  if (angularItems.length > 0) {
    lines.push('  angular items (name, selector, inputs/outputs, sources):');
    for (const apiItem of angularItems.slice(0, 40)) {
      const selectorText = apiItem.selector ?? apiItem.pipeName ?? '(no selector)';
      lines.push(`    ${apiItem.name}  ${selectorText}  in=${apiItem.inputs.length} out=${apiItem.outputs.length}  [${apiItem.sources.join(', ')}]`);
    }
    if (angularItems.length > 40) lines.push(`    (+${angularItems.length - 40} more)`);
  }
  return lines.join('\n');
}
