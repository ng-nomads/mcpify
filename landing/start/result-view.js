/** The last screen: the commands, in groups, each with its own numbers. */
import { nextSteps, resultGroups } from './engine/index.js';
import { copyButton, element } from './dom.js';

function blockView(block, index) {
  const code = block.code && element('div', { className: 'code' }, [
    element('div', { className: 'code-head' }, [element('span', { textContent: block.label ?? 'Terminal' }), copyButton(block.code, block.title)]),
    element('pre', {}, element('code', { textContent: block.code })),
  ]);
  return element('li', { className: 'block' }, [
    element('h4', {}, [element('span', { className: 'num', textContent: String(index + 1) }), block.title]),
    code,
    block.note && element('p', { className: 'note', textContent: block.note }),
  ]);
}

/** One "What next" card. A link opens in a new tab when it goes to another site. */
function nextView(item) {
  const external = item.href?.startsWith('http');
  const link = item.href && element('a', {
    href: item.href, textContent: item.link ?? 'Open',
    ...(external ? { target: '_blank', rel: 'noopener' } : {}),
  });
  return element('li', {}, [element('strong', { textContent: item.title }), element('p', { textContent: item.text }), link]);
}

/** The "What next" section, or nothing when the data has no items for these answers. */
function nextSection(data, answers) {
  const items = nextSteps(data, answers);
  if (items.length === 0) return undefined;
  return element('section', { className: 'next', ariaLabel: 'What next' }, [
    element('h3', { textContent: 'What next' }),
    element('ol', { className: 'next-list' }, items.map(nextView)),
  ]);
}

/** The result screen for these answers. `data` is the loaded data (see engine/index.js). */
export function resultView(data, answers, startAgain) {
  const groups = resultGroups(data, answers);
  const sections = groups.map((group, index) => element('div', { className: 'group' }, [
    index === 0 ? element('h2', { tabIndex: -1, textContent: group.heading }) : element('h3', { textContent: group.heading }),
    group.intro && element('p', { className: 'group-intro', textContent: group.intro }),
    element('ol', { className: 'blocks' }, group.blocks.map(blockView)),
  ]));
  const again = element('button', { type: 'button', className: 'btn', textContent: 'Start again' });
  again.addEventListener('click', startAgain);
  return [element('p', { className: 'count', textContent: 'Your commands' }), ...sections, nextSection(data, answers), element('div', { className: 'row' }, again)].filter(Boolean);
}
