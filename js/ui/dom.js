import { iconUrl } from '../art/icons.js';
import { t } from '../language/index.js';

/** Creates an element: h('button', { class: 'x', onclick }, 'text', child). */
export function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) element.addEventListener(key.slice(2), value);
    else element.setAttribute(key, value === true ? '' : value);
  }
  element.append(...children.flat().filter((child) => child !== null && child !== undefined && child !== false));
  return element;
}

export function icon(name, className = 'icon') {
  return h('img', { class: className, src: iconUrl(name), alt: '', draggable: 'false' });
}

export function show(root, ...children) {
  root.replaceChildren(...children);
  window.scrollTo(0, 0);
}

/** Text for the energy price of a command. */
export function costLabel(command) {
  if (command.cost < 0) return `+${-command.cost}`;
  return command.cost === 0 ? t().free : `−${command.cost}`;
}
