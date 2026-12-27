/** Names, kinds and fixed texts of the library model. */

/** The schema version of the data file. Change it when a field changes meaning. */
export const SCHEMA_VERSION = 1;

/** The name of a source adapter. */
export type SourceName = 'package' | 'shipped' | 'neo-docs' | 'compodoc' | 'storybook' | 'ngcode';

/** The kinds that are Angular declarations or injectables. */
export const ANGULAR_KINDS = ['component', 'directive', 'pipe', 'service', 'ngmodule'] as const;

/**
 * The selector that Angular gives a component without a selector. It is an
 * internal placeholder, so mcpify drops it: the item has no selector.
 */
export const PLACEHOLDER_SELECTOR = 'ng-component';

/** The text for a component or directive without a selector. */
export const NO_SELECTOR_TEXT = 'no selector (base class or used by routing/dialogs only)';

/** The kind of a public export. */
export type ItemKind =
  | (typeof ANGULAR_KINDS)[number]
  | 'class'
  | 'function'
  | 'constant'
  | 'type';
