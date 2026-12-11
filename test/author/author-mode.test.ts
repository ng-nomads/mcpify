import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { shippedAdapter } from '../../src/adapters/shipped/read-shipped-source.js';
import { initLibrary } from '../../src/author/init-library.js';
import { writeEditorConfig } from '../../src/author/write-editor-config.js';
import { readCliOptions } from '../../src/cli/read-cli-options.js';
import { runBuild } from '../../src/cli/run-build.js';
import { collectLibrary } from '../../src/collect/collect-library.js';
import { ACME_PACKAGE, STORYBOOK_DOCS } from '../support/fixture-paths.js';

const workFolder = mkdtempSync(join(tmpdir(), 'mcpify-author-'));
const repo = join(workFolder, 'repo');
const projectDir = join(repo, 'projects', 'acme-ui');
const distDir = join(repo, 'dist', 'acme-ui');
const readJson = (file: string) => JSON.parse(readFileSync(file, 'utf8'));

function makeRepo(): void {
  mkdirSync(projectDir, { recursive: true });
  writeFileSync(join(repo, 'package.json'), JSON.stringify({ name: 'acme-workspace', private: true, scripts: { build: 'ng build' } }, null, 2) + '\n');
  writeFileSync(join(projectDir, 'ng-package.json'), JSON.stringify({ dest: '../../dist/acme-ui' }));
  writeFileSync(join(projectDir, 'package.json'), JSON.stringify({ name: '@acme/ui', version: '1.2.0' }, null, 2));
  cpSync(STORYBOOK_DOCS, projectDir, { recursive: true });
}

afterAll(() => rmSync(workFolder, { recursive: true, force: true }));

describe('author mode', () => {
  makeRepo();

  it('init --dry-run changes nothing', () => {
    const text = initLibrary({ repoRoot: repo, isDryRun: true, mcpifyVersion: '0.1.0' });
    expect(text).toContain('Would change projects/acme-ui/package.json');
    expect(readJson(join(projectDir, 'package.json')).mcpify).toBeUndefined();
  });

  it('init adds the data field, the build:mcp script and the dev dependency', () => {
    const text = initLibrary({ repoRoot: repo, isDryRun: false, mcpifyVersion: '0.1.0' });
    expect(text).toContain('claude mcp add --scope project acme-ui');
    expect(readJson(join(projectDir, 'package.json')).mcpify).toEqual({ data: './mcp/library.json' });
    const root = readJson(join(repo, 'package.json'));
    expect(root.scripts).toEqual({ build: 'ng build', 'build:mcp': 'mcpify build --dist dist/acme-ui --docs .' });
    expect(root.devDependencies).toEqual({ '@ng-nomads/mcpify': '^0.1.0' });
  });

  it('build writes a portable data file into the built package', () => {
    cpSync(ACME_PACKAGE, distDir, { recursive: true });
    const built = readJson(join(distDir, 'package.json'));
    writeFileSync(join(distDir, 'package.json'), JSON.stringify({ ...built, mcpify: { data: './mcp/library.json' } }));
    const text = runBuild(readCliOptions(['build', '--root', repo]));
    expect(text).toContain('Wrote dist/acme-ui/mcp/library.json');
    const dataText = readFileSync(join(distDir, 'mcp', 'library.json'), 'utf8');
    expect(dataText).not.toContain(workFolder);
    expect(dataText).not.toContain(realpathSync(workFolder));
    const dataModel = JSON.parse(dataText);
    expect(dataModel).toMatchObject({ generator: 'mcpify', schemaVersion: 1, name: '@acme/ui' });
    expect(dataModel.entryPoints[0]).toEqual({ importPath: '@acme/ui', typesFile: 'types/acme-ui.d.ts', moduleFile: 'fesm2022/acme-ui.mjs' });
  });

  it('a consumer gets the shipped docs without any docs folder', () => {
    const app = join(workFolder, 'app');
    cpSync(distDir, join(app, 'node_modules', '@acme', 'ui'), { recursive: true });
    const model = collectLibrary({ packageName: '@acme/ui', root: app });
    const shipped = model.sources.find((report) => report.source === 'shipped')!;
    expect(shipped.found).toBe(true);
    expect(shipped.notes).toContain('Built from: package, storybook.');
    const button = model.items.find((candidate) => candidate.name === 'ButtonComponent')!;
    expect(button.sources).toEqual(['package', 'shipped']);
    expect(button.inputs.find((input) => input.name === 'variant')!.sources).toEqual(['package', 'shipped']);
    expect(model.examples.some((example) => example.title === 'Components/Button / Outlined' && example.source === 'shipped')).toBe(true);
    expect(model.pages.find((page) => page.id === 'mdx-button')).toMatchObject({ itemName: 'ButtonComponent', source: 'shipped' });
  });

  it('refuses a data file path outside the package', () => {
    const result = shippedAdapter.read({ packageDir: distDir, packageJson: { mcpify: '../../package.json' }, docsDirs: [] });
    expect(result.report.found).toBe(false);
    expect(result.report.notes[0]).toContain('outside the package');
  });

  it('refuses a data file from a newer mcpify', () => {
    const file = join(distDir, 'mcp', 'library.json');
    writeFileSync(file, JSON.stringify({ ...readJson(file), schemaVersion: 99 }));
    const result = shippedAdapter.read({ packageDir: distDir, packageJson: {}, docsDirs: [] });
    expect(result.report.notes[0]).toContain('Update @ng-nomads/mcpify');
    expect(existsSync(file)).toBe(true);
  });
});

describe('editor config', () => {
  it('writes Claude Code, Cursor and VS Code configs with a pinned version', () => {
    const text = writeEditorConfig(['@acme/ui'], 'all', '0.1.0');
    expect(text).toContain('claude mcp add --scope project acme-ui -- npx -y @ng-nomads/mcpify@0.1.0 --package @acme/ui');
    expect(text).toContain('# Cursor: .cursor/mcp.json');
    expect(text).toContain('"type": "stdio"');
    expect(writeEditorConfig(['@acme/ui', '@acme/charts'], 'cursor', '0.1.0')).toContain('"angular-libraries"');
  });
});
