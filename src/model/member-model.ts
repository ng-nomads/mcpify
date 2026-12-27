/** The members of an Angular item: inputs, outputs, slots, template slots, signals and methods. */
import type { SourceName } from './model-constants.js';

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

/** One property of a template context. `$implicit` is the value of `let-name`. */
export interface TemplateContextProperty {
  name: string;
  type?: string;
}

/**
 * One template that the parent gives in an `<ng-template>`: a content query
 * that reads a `TemplateRef`. The ngcode manifest gives them.
 */
export interface TemplateSlot {
  /** The class property of the query. */
  property: string;
  /** The first query argument as written: a class name or a quoted template ref name. */
  locator?: string;
  /** `type`: a directive class finds the template. `ref`: a template ref name (`#footer`) finds it. */
  locatorKind?: 'type' | 'ref';
  /** True when the component reads all matching templates. */
  multiple?: boolean;
  required?: boolean;
  /** The type of the template context, for example `RowContext`. */
  contextType?: string;
  context?: TemplateContextProperty[];
  description?: string;
}

/** One public signal of a component (`signal()`, `computed()`, `linkedSignal()`). */
export interface SignalMember {
  name: string;
  /** The type of the value. */
  type?: string;
  /** True when a parent can set the value (`signal()`, `linkedSignal()`). */
  writable?: boolean;
  description?: string;
}

/** One public method of a service or class. */
export interface MethodMember {
  name: string;
  signature: string;
  description?: string;
}
