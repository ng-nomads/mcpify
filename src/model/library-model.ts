/**
 * The normalized model of one Angular library.
 * Every adapter fills a part of it. The merge step joins the parts.
 * The server and the data file (`mcp/library.json`) use this model.
 */
import type { ContentSlot, InputMember, MethodMember, OutputMember, SignalMember, TemplateSlot } from './member-model.js';
import type { ItemKind, SourceName } from './model-constants.js';

export * from './member-model.js';
export * from './model-constants.js';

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
  /** Templates that the parent gives in `<ng-template>` (from the ngcode manifest). */
  templateSlots?: TemplateSlot[];
  /** Public signals (from the ngcode manifest). */
  signals?: SignalMember[];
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
  /** The styles of the example (from the ngcode manifest). */
  scss?: string;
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
