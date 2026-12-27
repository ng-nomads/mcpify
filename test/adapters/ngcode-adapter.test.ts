/**
 * Criteria 18 and 21: mcpify finds and reads `manifests/ngcode.json`, skips a
 * bad file with a note, and `inspect` reports the manifest as a source.
 */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { ngcodeAdapter } from '../../src/adapters/ngcode/read-ngcode-source.js';
import { formatReport, runInspect } from '../../src/cli/run-inspect.js';
import { readCliOptions } from '../../src/cli/read-cli-options.js';
import { collectLibrary } from '../../src/collect/collect-library.js';
import { ACME_PACKAGE, CONSUMER_APP, NGCODE_DOCS, STORYBOOK_DOCS } from '../support/fixture-paths.js';

const MANIFEST = join(NGCODE_DOCS, 'manifests/ngcode.json');
const workFolder = mkdtempSync(join(tmpdir(), 'mcpify-ngcode-'));
afterAll(() => rmSync(workFolder, { recursive: true, force: true }));

/** Makes a docs folder with `manifests/ngcode.json` that has the given text. */
function makeDocsFolder(name: string, text: string): string {
  const folder = join(workFolder, name);
  mkdirSync(join(folder, 'manifests'), { recursive: true });
  writeFileSync(join(folder, 'manifests/ngcode.json'), text);
  return folder;
}

const withVersion = (version: unknown): string => JSON.stringify({ ...JSON.parse(readFileSync(MANIFEST, 'utf8')), schemaVersion: version });
const collect = (docsDirs: string[]) => collectLibrary({ packageName: '@acme/ui', root: CONSUMER_APP, docsDirs });
const ngcodeReport = (docsDirs: string[]) => collect(docsDirs).sources.find((report) => report.source === 'ngcode');

describe('ngcode adapter: finding the manifest (criterion 18)', () => {
  it('reads the manifest from a built Storybook folder and from the folder above it', () => {
    for (const folder of [NGCODE_DOCS, dirname(NGCODE_DOCS)]) {
      const result = ngcodeAdapter.read({ docsDirs: [folder] });
      expect(result.report).toMatchObject({ found: true, locations: [MANIFEST] });
      expect(result.items.map((item) => item.name)).toEqual(['ButtonComponent', 'CardComponent', 'GhostComponent']);
    }
  });

  it('reads the manifest from a Storybook folder that the package ships', () => {
    const packageDir = join(workFolder, 'shipped-ui');
    cpSync(ACME_PACKAGE, packageDir, { recursive: true });
    mkdirSync(join(packageDir, 'docs/storybook/manifests'), { recursive: true });
    cpSync(MANIFEST, join(packageDir, 'docs/storybook/manifests/ngcode.json'));
    const model = collectLibrary({ packageFolder: packageDir });
    expect(model.sources.find((report) => report.source === 'ngcode')).toMatchObject({ found: true });
    expect(model.examples.some((example) => example.source === 'ngcode')).toBe(true);
  });

  it('reads one file only one time when two folders point to it', () => {
    const result = ngcodeAdapter.read({ docsDirs: [NGCODE_DOCS, dirname(NGCODE_DOCS)] });
    expect(result.report.locations).toHaveLength(1);
  });

  it('without a manifest, the model has no ngcode source and does not change', () => {
    const emptyFolder = join(workFolder, 'no-manifest');
    mkdirSync(emptyFolder, { recursive: true });
    const before = collect([STORYBOOK_DOCS]);
    const after = collect([STORYBOOK_DOCS, emptyFolder]);
    expect(after.sources.map((report) => report.source)).not.toContain('ngcode');
    expect(JSON.stringify(after)).toBe(JSON.stringify(before));
    expect(formatReport(after)).toBe(formatReport(before));
  });
});

describe('ngcode adapter: bad files (criterion 19)', () => {
  it('skips malformed JSON with a note and keeps the other sources', () => {
    const folder = makeDocsFolder('malformed', '{ "schemaVersion": 1, "components": [');
    const model = collect([STORYBOOK_DOCS, folder]);
    const report = model.sources.find((entry) => entry.source === 'ngcode')!;
    expect(report.found).toBe(false);
    expect(report.notes[0]).toContain('not valid JSON. Skipped.');
    expect(model.examples.some((example) => example.source === 'ngcode')).toBe(false);
    expect(model.items.find((item) => item.name === 'ButtonComponent')!.sources).not.toContain('ngcode');
  });

  it('skips an unknown schema version with a note', () => {
    expect(ngcodeReport([makeDocsFolder('v2', withVersion(2))])!.notes[0]).toContain('schema version 2 is not supported (this mcpify reads 1). Skipped. Update @ng-nomads/mcpify.');
    expect(ngcodeReport([makeDocsFolder('v0', withVersion('zero'))])!.notes[0]).toMatch(/schema version zero is not supported .*Skipped\.$/);
  });

  it('skips a manifest without a components list, and components without a name', () => {
    expect(ngcodeReport([makeDocsFolder('no-list', '{ "schemaVersion": 1 }')])!.notes[0]).toContain('no components list');
    const odd = JSON.stringify({ schemaVersion: 1, components: [{ title: 'No name' }, { name: 'CardComponent', inputs: 'bad', states: [{ codeStatus: 'ready' }] }] });
    const result = ngcodeAdapter.read({ docsDirs: [makeDocsFolder('odd', odd)] });
    expect(result.items.map((item) => item.name)).toEqual(['CardComponent']);
    expect(result.examples).toEqual([]);
  });
});

describe('inspect reports the manifest (criterion 21)', () => {
  it('shows the path, the counts, the warnings and the skipped states', () => {
    const text = runInspect(readCliOptions(['inspect', '--root', CONSUMER_APP, '--package', '@acme/ui', '--docs', NGCODE_DOCS]));
    expect(text).toContain('ngcode    found  components=3 states=4 examples=2 statesWithoutCode=2 templateSlots=1 signals=2 warnings=1');
    expect(text).toContain(`at ${MANIFEST}`);
    expect(text).toContain('note: Manifest warning: Components/List: the component is from a .d.ts file');
    expect(text).toContain('note: 2 state(s) have no static code (computed or none), so they are not examples: components-button--dynamic, components-button--empty.');
    expect(text).toContain('note: 1 item(s) not in the public API were skipped: GhostComponent.');
  });

  it('shows a skipped manifest as not found, with the reason', () => {
    const folder = makeDocsFolder('inspect-v9', withVersion(9));
    const text = runInspect(readCliOptions(['inspect', '--root', CONSUMER_APP, '--package', '@acme/ui', '--docs', folder]));
    expect(text).toMatch(/ngcode {4}not found\n {6}note: .*schema version 9 is not supported/);
  });
});
