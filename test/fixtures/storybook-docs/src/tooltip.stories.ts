import type { Meta, StoryFn } from '@storybook/angular';

export default {
  title: 'Directives/Tooltip',
} as Meta;

const Template: StoryFn = (args) => ({
  props: args,
  template: `<button acmeTooltip="Copy the link">Copy</button>`,
});

export const Default = Template.bind({});
Default.args = { acmeTooltip: 'Copy the link' };
