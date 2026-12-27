/**
 * The `ngcode` adapter: reads `manifests/ngcode.json`, the component manifest
 * that `@ng-nomads/storybook-addon-ngcode` writes into a built Storybook. It
 * looks in each docs folder and in the package folder (a shipped Storybook).
 *
 * The source is optional: without a manifest, the model has no `ngcode`
 * report, so the output is the same as before.
 */
import type { PartialItem, SourceResult } from '../../model/source-result.js';
import { createEmptyResult } from '../../model/source-result.js';
import type { AdapterContext, SourceAdapter } from '../source-adapter.js';
import { hasName, mapComponent, mapStates } from './map-ngcode-component.js';
import { asList } from './map-ngcode-members.js';
import type { NgcodeManifest } from './ngcode-manifest-types.js';
import { findManifestPaths, readManifestFile } from './read-ngcode-manifest.js';

/** The most manifest warnings and state ids that go into the notes. */
const MAX_NOTE_ENTRIES = 10;

/** What all manifests had, for the counts of the report. */
interface Totals {
  components: number;
  skippedStates: number;
  warnings: number;
}

/** Reads the ngcode manifests. */
export const ngcodeAdapter: SourceAdapter = {
  source: 'ngcode',
  optional: true,
  read(context: AdapterContext): SourceResult {
    const result = createEmptyResult('ngcode');
    const totals: Totals = { components: 0, skippedStates: 0, warnings: 0 };
    const folders = [...context.docsDirs, ...(context.packageDir ? [context.packageDir] : [])];
    for (const path of findManifestPaths(folders)) {
      const file = readManifestFile(path);
      if (file.manifest) addManifest(result, path, file.manifest, totals);
      else result.report.notes.push(`${path}: ${file.problem}`);
    }
    if (result.report.found) result.report.counts = countResult(result, totals);
    return result;
  },
};

function addManifest(result: SourceResult, path: string, manifest: NgcodeManifest, totals: Totals): void {
  const components = asList(manifest.components).filter(hasName);
  const skipped: string[] = [];
  for (const component of components) {
    result.items.push(mapComponent(component));
    const states = mapStates(component);
    result.examples.push(...states.examples);
    skipped.push(...states.skippedIds);
  }
  const warnings = asList(manifest.warnings);
  totals.components += components.length;
  totals.skippedStates += skipped.length;
  totals.warnings += warnings.length;
  result.report.found = true;
  result.report.locations.push(path);
  addNotes(result.report.notes, manifest, skipped);
}

function countResult(result: SourceResult, totals: Totals): Record<string, number> {
  const sum = (count: (item: PartialItem) => number) => result.items.reduce((total, item) => total + count(item), 0);
  return {
    components: totals.components,
    states: result.examples.length + totals.skippedStates,
    examples: result.examples.length,
    statesWithoutCode: totals.skippedStates,
    templateSlots: sum((item) => item.templateSlots?.length ?? 0),
    signals: sum((item) => item.signals?.length ?? 0),
    warnings: totals.warnings,
  };
}

function addNotes(notes: string[], manifest: NgcodeManifest, skipped: string[]): void {
  const generator = manifest.generator;
  if (generator?.name) notes.push(`Made by ${generator.name}${generator.version ? ` ${generator.version}` : ''}.`);
  if (skipped.length > 0) {
    notes.push(`${skipped.length} state(s) have no static code (computed or none), so they are not examples: ${skipped.slice(0, MAX_NOTE_ENTRIES).join(', ')}.`);
  }
  const warnings = asList(manifest.warnings);
  for (const warning of warnings.slice(0, MAX_NOTE_ENTRIES)) notes.push(`Manifest warning: ${warning.component ?? '?'}: ${warning.reason ?? ''}`);
  if (warnings.length > MAX_NOTE_ENTRIES) notes.push(`(+${warnings.length - MAX_NOTE_ENTRIES} more manifest warnings)`);
}
