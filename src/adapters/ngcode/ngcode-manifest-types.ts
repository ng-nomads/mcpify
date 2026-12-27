/**
 * The parts of `manifests/ngcode.json` (schema version 1) that mcpify reads.
 * The file comes from `@ng-nomads/storybook-addon-ngcode`. Its public contract
 * is `manifest.schema.json` in that package. The file is untrusted input, so
 * every field is optional here and the mapper checks each value.
 */

/** The manifest schema version that this mcpify reads. */
export const NGCODE_SCHEMA_VERSION = 1;

/** The paths of the manifest, relative to a docs folder or the package folder. */
export const NGCODE_MANIFEST_CANDIDATES = [
  'manifests/ngcode.json',
  'storybook-static/manifests/ngcode.json',
  'docs/storybook/manifests/ngcode.json',
  'dist/storybook/manifests/ngcode.json',
];

export interface NgcodeInput {
  name?: string;
  property?: string;
  type?: string;
  required?: boolean;
  defaultValue?: string;
  api?: string;
  description?: string;
  deprecated?: string;
}

export interface NgcodeOutput {
  name?: string;
  property?: string;
  type?: string;
  fromModel?: boolean;
  description?: string;
}

export interface NgcodeQuery {
  property?: string;
  multiple?: boolean;
  required?: boolean;
  locator?: string;
  locatorKind?: string;
  template?: boolean;
  context?: { type?: string; properties?: Array<{ name?: string; type?: string }> };
  description?: string;
}

export interface NgcodeSignal {
  name?: string;
  type?: string;
  writable?: boolean;
  description?: string;
}

export interface NgcodeState {
  id?: string;
  name?: string;
  description?: string;
  args?: Record<string, unknown>;
  codeStatus?: string;
  html?: string;
  ts?: string;
  scss?: string;
}

export interface NgcodeComponent {
  title?: string;
  name?: string;
  selector?: string;
  importPath?: string;
  standalone?: boolean;
  exportAs?: string[];
  description?: string;
  deprecated?: string;
  inputs?: NgcodeInput[];
  outputs?: NgcodeOutput[];
  slots?: Array<{ selector?: string; description?: string }>;
  queries?: NgcodeQuery[];
  signals?: NgcodeSignal[];
  states?: NgcodeState[];
}

export interface NgcodeManifest {
  schemaVersion?: unknown;
  generator?: { name?: string; version?: string };
  components?: NgcodeComponent[];
  warnings?: Array<{ component?: string; file?: string; reason?: string }>;
}
