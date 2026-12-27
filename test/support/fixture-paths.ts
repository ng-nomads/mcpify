/**
 * Paths of the checked-in fixtures.
 */
import { fileURLToPath } from 'node:url';

function fixture(path: string): string {
  return fileURLToPath(new URL(`../fixtures/${path}`, import.meta.url));
}

/** An app folder with `node_modules/@acme/ui` (a tiny APF-style package). */
export const CONSUMER_APP = fixture('consumer-app');
export const ACME_PACKAGE = fixture('consumer-app/node_modules/@acme/ui');
export const STORYBOOK_DOCS = fixture('storybook-docs');
export const COMPODOC_DOCS = fixture('compodoc-docs');
export const NEO_DOCS_SITE = fixture('neo-docs-site');
/** A built Storybook folder with only `manifests/ngcode.json`. */
export const NGCODE_DOCS = fixture('ngcode-docs/storybook-static');
export const MAIN_SCRIPT = fileURLToPath(new URL('../../dist/cli/main.js', import.meta.url));
