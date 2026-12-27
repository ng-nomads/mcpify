import { describe, expect, it } from 'vitest';
import { readEnvOptions } from '../../src/cli/env/read-env-options.js';
import { readCliOptions } from '../../src/cli/read-cli-options.js';

const ENV = { MCPIFY_PACKAGE: '@acme/ui', MCPIFY_ROOT: 'apps/shop', MCPIFY_DOCS: '@acme/ui=docs' };

describe('settings from environment variables', () => {
  it('uses the variables when there are no flags', () => {
    expect(readCliOptions([], ENV)).toMatchObject({ packages: ['@acme/ui'], root: 'apps/shop', docs: ['@acme/ui=docs'] });
    expect(readCliOptions(['inspect'], ENV).packages).toEqual(['@acme/ui']);
  });

  it('gives the flags priority over the variables', () => {
    const options = readCliOptions(['--package', 'other', '--root', 'here', '--docs', 'd'], ENV);
    expect(options).toMatchObject({ packages: ['other'], root: 'here', docs: ['d'] });
  });

  it('does not use MCPIFY_PACKAGE with --dist', () => {
    expect(readCliOptions(['--dist', 'dist/ui'], ENV).packages).toEqual([]);
  });

  it('reads the root from MCPIFY_ROOT with a --package flag', () => {
    expect(readCliOptions(['-p', 'other'], ENV).root).toBe('apps/shop');
  });

  it('splits package names at commas and spaces, and docs at commas', () => {
    const options = readEnvOptions({ MCPIFY_PACKAGE: ' a, b  c,,\nd ', MCPIFY_DOCS: 'a=x y, b=z,' });
    expect(options.packages).toEqual(['a', 'b', 'c', 'd']);
    expect(options.docs).toEqual(['a=x y', 'b=z']);
  });

  it('ignores empty variables', () => {
    const env = { MCPIFY_PACKAGE: ' , ', MCPIFY_ROOT: '  ', MCPIFY_DOCS: '' };
    expect(readEnvOptions(env)).toEqual({ packages: [], docs: [], root: undefined });
    expect(readCliOptions([], env)).toMatchObject({ packages: [], root: process.cwd(), docs: [] });
  });

  it('does not use the variables for other commands', () => {
    for (const command of ['build', 'init', 'config']) {
      expect(readCliOptions([command], ENV)).toMatchObject({ packages: [], root: process.cwd(), docs: [] });
    }
  });
});
