/**
 * Golden test: without an ngcode manifest, the output of `inspect`, the JSON
 * model and every tool stays byte-identical. Set UPDATE_GOLDEN=1 to write the
 * files again (only for a change that is on purpose).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { COMPODOC_DOCS, CONSUMER_APP, NEO_DOCS_SITE, STORYBOOK_DOCS } from '../support/fixture-paths.js';
import { writeGoldenText } from '../support/golden-output.js';

const golden = (name: string): string => fileURLToPath(new URL(`./${name}.golden.txt`, import.meta.url));

async function expectGolden(name: string, text: string): Promise<void> {
  const file = golden(name);
  if (process.env['UPDATE_GOLDEN'] === '1') writeFileSync(file, text);
  expect(text).toBe(readFileSync(file, 'utf8'));
}

describe('output without an ngcode manifest', () => {
  it('is the same for the package and all docs sources', async () => {
    const docsDirs = [STORYBOOK_DOCS, COMPODOC_DOCS, NEO_DOCS_SITE];
    await expectGolden('all-sources', await writeGoldenText({ packageName: '@acme/ui', root: CONSUMER_APP, docsDirs }));
  });

  it('is the same for the package only', async () => {
    await expectGolden('package-only', await writeGoldenText({ packageName: '@acme/ui', root: CONSUMER_APP }));
  });

  it('is the same for docs only (no package)', async () => {
    await expectGolden('docs-only', await writeGoldenText({ docsDirs: [STORYBOOK_DOCS, COMPODOC_DOCS] }));
  });
});
