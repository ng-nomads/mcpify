import type { Meta, StoryObj } from '@storybook/angular';
import { ButtonComponent } from '@acme/ui';

const meta: Meta<ButtonComponent> = {
  title: 'Components/Button',
  component: ButtonComponent,
  parameters: {
    docs: {
      description: {
        component: 'Use **one** filled button per screen for the main action.',
      },
    },
  },
  argTypes: {
    variant: {
      description: 'Filled for the main action, outlined for other actions.',
      options: ['filled', 'outlined', 'text'],
      control: { type: 'radio' },
      table: { defaultValue: { summary: "'filled'" } },
    },
    label: { description: 'The text on the button. Keep it short: one or two words.' },
    clicked: { action: 'clicked', description: 'Emits the mouse event.' },
    internalOnly: { description: 'Not an input of the component.' },
  },
  args: {
    label: 'Save',
    'aria-label': 'Save the form',
  },
};
export default meta;

type Story = StoryObj<ButtonComponent>;

/** The main action of a screen. */
export const Primary: Story = {
  args: { variant: 'filled' },
};

export const Outlined: Story = {
  args: { ...Primary.args, variant: 'outlined' },
  render: (args) => ({
    props: args,
    template: `<acme-button variant="outlined" label="Cancel" aria-label="Cancel the form"></acme-button>`,
  }),
};

export const WithIcon: Story = {
  name: 'With icon',
  parameters: {
    docs: {
      source: {
        code: '<acme-button label="Add" aria-label="Add an item"><acme-icon acmeButtonIcon name="add" /></acme-button>',
      },
      description: { story: 'Put the icon in the `acmeButtonIcon` slot.' },
    },
  },
};
