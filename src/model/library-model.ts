/**
 * The normalized model of one Angular library.
 * Every adapter fills a part of it. The merge step joins the parts.
 * The server and the data file (`mcp/library.json`) use this model.
 */

/** The schema version of the data file. Change it when a field changes meaning. */
export const SCHEMA_VERSION = 1;

/** The name of a source adapter. */
export type SourceName = 'package' | 'shipped' | 'neo-docs' | 'compodoc' | 'storybook';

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

/** The default value text when the default is not a plain literal (it is computed at run time). */
export const COMPUTED_DEFAULT = 'computed';

/** The note that goes with a computed default. */
export const COMPUTED_DEFAULT_NOTE = 'default is computed at runtime';

/** How an input is declared. */
export type InputApi = 'signal' | 'model' | 'decorator';

/** One input of a component or directive. */
export interface InputMember {
  /** The public name in templates (the alias, if there is one). */
  name: string;
  /** The class property name. */
  property?: string;
  /** The type that the input accepts. */
  type?: string;
  required?: boolean;
  /**
   * The default value as source text, for example `'line'` or `false`.
   * `computed` (no quotes) when the package default is not a plain literal.
   */
  defaultValue?: string;
  description?: string;
  deprecated?: string;
  api?: InputApi;
  sources: SourceName[];
}

/** One output of a component or directive. */
export interface OutputMember {
  name: string;
  property?: string;
  /** The type of the emitted value. */
  type?: string;
  description?: string;
  /** True when the output comes from a `model()` input (two-way binding). */
  fromModel?: boolean;
  sources: SourceName[];
}

/** One `ng-content` slot. `*` is the default slot. */
export interface ContentSlot {
  selector: string;
  description?: string;
}

/** One public method of a service or class. */
export interface MethodMember {
  name: string;
  signature: string;
  description?: string;
}

/** One public export of the library. */
export interface ApiItem {
  /** The exported name (class name for Angular items). */
  name: string;
  kind: ItemKind;
  /** The import path, for example `@acme/ui` or `@acme/ui/button`. */
  importPath?: string;
  selector?: string;
  pipeName?: string;
  exportAs?: string[];
  standalone?: boolean;
  description?: string;
  deprecated?: string;
  inputs: InputMember[];
  outputs: OutputMember[];
  slots: ContentSlot[];
  methods: MethodMember[];
  /** For an NgModule: the names that it exports. */
  exports?: string[];
  /** The name of the class that this class extends. */
  extends?: string;
  /** True for an `abstract` class. */
  abstract?: boolean;
  /** For a function, constant or type: the declaration text. */
  signature?: string;
  /** The sources that gave data for this item. */
  sources: SourceName[];
  /** For each field: the source that won. */
  fieldSources: Record<string, SourceName>;
}

/** One example or story. */
export interface Example {
  id: string;
  title: string;
  /** The name of the item that the example shows. */
  itemName?: string;
  /** The import path of the item, when the source knows it. */
  importPath?: string;
  description?: string;
  html?: string;
  ts?: string;
  /** Story args, used to make HTML when the story has no template. */
  args?: Record<string, unknown>;
  source: SourceName;
}

/** One docs page as plain text. */
export interface DocPage {
  id: string;
  title: string;
  text: string;
  itemName?: string;
  file?: string;
  source: SourceName;
}

/** One entry point of the package. */
export interface EntryPoint {
  importPath: string;
  typesFile?: string;
  moduleFile?: string;
}

/** What one adapter found. */
export interface SourceReport {
  source: SourceName;
  found: boolean;
  locations: string[];
  counts: Record<string, number>;
  notes: string[];
}

/** The model of one library. */
export interface LibraryModel {
  schemaVersion: number;
  generator: 'mcpify';
  name: string;
  version?: string;
  description?: string;
  angularVersion?: string;
  entryPoints: EntryPoint[];
  items: ApiItem[];
  examples: Example[];
  pages: DocPage[];
  sources: SourceReport[];
}
