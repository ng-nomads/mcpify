/**
 * Maps one manifest component to a partial item and its states to examples.
 * Only a state with `codeStatus: 'ready'` and code becomes an example. A
 * `computed` or `none` state has no static code: it is counted, not shown.
 */
import type { PartialExample, PartialItem } from '../../model/source-result.js';
import type { NgcodeComponent, NgcodeState } from './ngcode-manifest-types.js';
import { asList, mapInputs, mapOutputs, mapSignals, mapSlots, mapTemplateSlots, readCode, readText, withoutEmpty } from './map-ngcode-members.js';

/** The examples of one component and the ids of the states without code. */
export interface MappedStates {
  examples: PartialExample[];
  skippedIds: string[];
}

/** Returns true when the component has a class name. A component without one is left out. */
export const hasName = (component: NgcodeComponent): boolean => Boolean(readText(component.name));

/** Maps the component fields. The merge step decides which fields win. */
export function mapComponent(component: NgcodeComponent): PartialItem {
  return withoutEmpty({
    name: readText(component.name)!,
    kind: 'component' as const,
    importPath: readText(component.importPath),
    selector: readText(component.selector),
    exportAs: asList(component.exportAs).filter((name) => typeof name === 'string'),
    standalone: typeof component.standalone === 'boolean' ? component.standalone : undefined,
    description: readText(component.description),
    deprecated: readText(component.deprecated),
    inputs: mapInputs(component),
    outputs: mapOutputs(component),
    slots: mapSlots(component),
    templateSlots: mapTemplateSlots(component),
    signals: mapSignals(component),
  });
}

/** Maps the states of one component. */
export function mapStates(component: NgcodeComponent): MappedStates {
  const mapped: MappedStates = { examples: [], skippedIds: [] };
  for (const state of asList(component.states)) {
    const id = readText(state.id);
    if (!id) continue;
    if (isReady(state)) mapped.examples.push(mapState(component, state, id));
    else mapped.skippedIds.push(id);
  }
  return mapped;
}

function isReady(state: NgcodeState): boolean {
  return state.codeStatus === 'ready' && Boolean(readCode(state.html) || readCode(state.ts));
}

function mapState(component: NgcodeComponent, state: NgcodeState, id: string): PartialExample {
  const title = readText(component.title) ?? readText(component.name)!;
  return withoutEmpty({
    id,
    title: `${title} / ${readText(state.name) ?? id}`,
    itemName: readText(component.name),
    description: readText(state.description),
    html: readCode(state.html),
    ts: readCode(state.ts),
    scss: readCode(state.scss),
    args: state.args && typeof state.args === 'object' && !Array.isArray(state.args) ? state.args : undefined,
    source: 'ngcode' as const,
  });
}
