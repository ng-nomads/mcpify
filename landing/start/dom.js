/** Small DOM helpers for the flow page. */

/** Makes an element with properties and children. Empty children (false, undefined) are left out. */
export function element(tag, props = {}, children = []) {
  const node = Object.assign(document.createElement(tag), props);
  for (const child of [].concat(children)) if (child) node.append(child);
  return node;
}

/** A Copy button for a code box. It says "Copied" (also to screen readers) for 2 s. */
export function copyButton(code, title) {
  const name = `Copy: ${title}`;
  const button = element('button', { type: 'button', className: 'copy', textContent: 'Copy', ariaLabel: name });
  const say = (label) => {
    Object.assign(button, { textContent: label, ariaLabel: label });
    setTimeout(() => Object.assign(button, { textContent: 'Copy', ariaLabel: name }), 2000);
  };
  button.addEventListener('click', () => {
    if (!navigator.clipboard) {
      say('Copy failed');
      return;
    }
    navigator.clipboard.writeText(code).then(() => say('Copied'), () => say('Copy failed'));
  });
  return button;
}
