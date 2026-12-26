/** The last screen: the commands, in groups, each with its own numbers. */
import { resultGroups } from './engine/index.js';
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
  return [element('p', { className: 'count', textContent: 'Your commands' }), ...sections, element('div', { className: 'row' }, again)];
}
