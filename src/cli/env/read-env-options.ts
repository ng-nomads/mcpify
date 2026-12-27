/**
 * Reads the settings of `serve` and `inspect` from environment variables.
 * Some hosts run a fixed command and can only set environment variables.
 */

/** The settings from the environment. An empty list or no value means "not set". */
export interface EnvOptions {
  packages: string[];
  docs: string[];
  root?: string;
}

/** Reads MCPIFY_PACKAGE, MCPIFY_ROOT and MCPIFY_DOCS. */
export function readEnvOptions(env: NodeJS.ProcessEnv = process.env): EnvOptions {
  return {
    packages: splitList(env.MCPIFY_PACKAGE, /[\s,]+/),
    docs: splitList(env.MCPIFY_DOCS, /,/),
    root: env.MCPIFY_ROOT?.trim() || undefined,
  };
}

/** Splits a value into trimmed items. Removes empty items. */
function splitList(value: string | undefined, separator: RegExp): string[] {
  return (value ?? '').split(separator).map((item) => item.trim()).filter(Boolean);
}
