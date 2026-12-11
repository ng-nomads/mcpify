import { describe, expect, it } from 'vitest';
import { assignDocsFolders, parseDocsArgument, toExplicitDocsArguments } from '../../src/cli/assign-docs-folders.js';
import { readCliOptions } from '../../src/cli/read-cli-options.js';
import { runConfig } from '../../src/cli/run-config.js';
import { runInspect } from '../../src/cli/run-inspect.js';
import { CONSUMER_APP, STORYBOOK_DOCS } from '../support/fixture-paths.js';

const inspect = (...args: string[]) => runInspect(readCliOptions(['inspect', '--root', CONSUMER_APP, ...args]));

describe('--docs belongs to one library', () => {
  it('parses <dir> and <package>=<dir>', () => {
    expect(parseDocsArgument('docs/storybook')).toEqual({ folder: 'docs/storybook' });
    expect(parseDocsArgument('@acme/ui=docs/storybook')).toEqual({ packageName: '@acme/ui', folder: 'docs/storybook' });
    expect(parseDocsArgument('acme-ui=./a=b')).toEqual({ packageName: 'acme-ui', folder: './a=b' });
    expect(parseDocsArgument('../a=b')).toEqual({ folder: '../a=b' });
  });

  it('gives a short --docs to the only library', () => {
    expect(assignDocsFolders(['sb'], ['@acme/ui'])).toEqual(new Map([['@acme/ui', ['sb']]]));
  });

  it('refuses a short --docs with more than one library', () => {
    expect(() => assignDocsFolders(['sb'], ['@acme/ui', '@acme/charts'])).toThrow(
      '--docs sb does not say which library it belongs to. With more than one library, use --docs <package>=<dir>, for example --docs @acme/ui=sb.',
    );
    expect(() => inspect('--package', '@acme/ui', '--package', '@acme/charts', '--docs', STORYBOOK_DOCS)).toThrow('does not say which library');
  });

  it('gives each explicit --docs to its library only', () => {
    const folders = assignDocsFolders(['@acme/ui=sb', '@acme/charts=cd', '@acme/ui=nd'], ['@acme/ui', '@acme/charts']);
    expect(folders).toEqual(new Map([['@acme/ui', ['sb', 'nd']], ['@acme/charts', ['cd']]]));
    expect(() => assignDocsFolders(['@acme/other=x'], ['@acme/ui'])).toThrow('"@acme/other" is not served');
  });

  it('does not attach the Storybook of one library to another library', () => {
    const text = inspect('--package', '@acme/ui', '--package', '@acme/charts', '--docs', `@acme/ui=${STORYBOOK_DOCS}`);
    const [ui, charts] = text.split('\n\n');
    expect(ui).toMatch(/^@acme\/ui 1\.2\.0/);
    expect(ui).toMatch(/storybook found/);
    expect(charts).toMatch(/^@acme\/charts 0\.4\.0/);
    expect(charts).toMatch(/storybook not found/);
  });

  it('config writes --docs in the explicit form', () => {
    const text = runConfig(readCliOptions(['config', '--package', '@acme/ui', '--docs', 'docs/storybook', '--editor', 'cursor']), '0.1.0');
    expect(text).toContain('"@acme/ui=docs/storybook"');
    expect(toExplicitDocsArguments(['x'], ['@acme/ui'])).toEqual(['--docs', '@acme/ui=x']);
  });
});
