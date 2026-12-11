import { describe, expect, it } from 'vitest';
import { readCsfFile } from '../../src/adapters/storybook/csf/read-csf-file.js';
import { mapArgTypes } from '../../src/adapters/storybook/csf/map-arg-types.js';
import { readMdxPage } from '../../src/adapters/storybook/read-mdx-page.js';
import { storybookAdapter } from '../../src/adapters/storybook/read-storybook-source.js';
import { STORYBOOK_DOCS } from '../support/fixture-paths.js';

const result = storybookAdapter.read({ docsDirs: [STORYBOOK_DOCS] });

describe('storybook adapter', () => {
  it('reads the index, the stories files and the MDX pages', () => {
    expect(result.report.found).toBe(true);
    expect(result.report.counts).toEqual({ indexEntries: 7, storiesFiles: 2, stories: 5, components: 2, mdxPages: 2 });
  });

  it('reads the meta: component, description, argTypes and args', () => {
    const button = result.items.find((candidate) => candidate.name === 'ButtonComponent')!;
    expect(button.description).toBe('Use **one** filled button per screen for the main action.');
    expect(button.inputs).toContainEqual(expect.objectContaining({ name: 'variant', type: "'filled' | 'outlined' | 'text'", defaultValue: "'filled'" }));
    expect(button.outputs).toEqual([{ name: 'clicked', description: 'Emits the mouse event.' }]);
  });

  it('gives a title hint when the meta has no component', () => {
    expect(result.items).toContainEqual(expect.objectContaining({ name: 'Tooltip', nameHint: 'Directives/Tooltip' }));
  });

  it('reads story args (with spread), render templates, source code and JSDoc descriptions', () => {
    const byId = Object.fromEntries(result.examples.map((example) => [example.id, example]));
    expect(byId['components-button--primary']).toMatchObject({ description: 'The main action of a screen.', args: { label: 'Save', variant: 'filled' } });
    expect(byId['components-button--outlined']!.args).toMatchObject({ variant: 'outlined', label: 'Save' });
    expect(byId['components-button--outlined']!.html).toContain('variant="outlined"');
    expect(byId['components-button--with-icon']).toMatchObject({ title: 'Components/Button / With icon', description: 'Put the icon in the `acmeButtonIcon` slot.' });
    expect(byId['directives-tooltip--default']!.html).toBe('<button acmeTooltip="Copy the link">Copy</button>');
  });

  it('lists index stories whose file is missing, without code', () => {
    const card = result.examples.find((example) => example.id === 'components-card--basic')!;
    expect(card).toMatchObject({ itemHint: 'Components/Card' });
    expect(card.html).toBeUndefined();
  });

  it('links an MDX page to the component of <Meta of={...}>', () => {
    const page = result.pages.find((candidate) => candidate.id === 'mdx-button')!;
    expect(page.itemName).toBe('ButtonComponent');
    expect(page.text).toContain('## Accessibility');
    expect(page.text).not.toContain('<Canvas');
    expect(page.text).not.toContain('import ');
  });
});

describe('CSF and MDX parts', () => {
  it('reads a CSF2 story with storyName', () => {
    const csf = readCsfFile('a.stories.ts', `
      export default { title: 'X/Y', component: Thing };
      const Template = (args) => ({ props: args, template: '<x-y></x-y>' });
      export const Big = Template.bind({});
      Big.args = { size: 'big' };
      Big.storyName = 'Big one';
    `)!;
    expect(csf.componentName).toBe('Thing');
    expect(csf.stories).toEqual([expect.objectContaining({ exportName: 'Big', name: 'Big one', args: { size: 'big' }, template: '<x-y></x-y>' })]);
  });

  it('returns undefined for a file without a default export', () => {
    expect(readCsfFile('b.stories.ts', 'export const A = {};')).toBeUndefined();
  });

  it('maps table categories and disabled argTypes', () => {
    const members = mapArgTypes(
      { hidden: { table: { disable: true } }, changed: { table: { category: 'Outputs' } }, size: { type: { name: 'number' } } },
      { size: 2 },
    );
    expect(members.inputs).toEqual([{ name: 'size', type: 'number', description: undefined, defaultValue: undefined }]);
    expect(members.outputs).toEqual([{ name: 'changed', description: undefined }]);
  });

  it('keeps code fences in MDX', () => {
    const { page } = readMdxPage('/x/guide.mdx', '# Guide\n\n```html\n<Meta title="not jsx" />\n```\n');
    expect(page.text).toContain('<Meta title="not jsx" />');
  });
});
