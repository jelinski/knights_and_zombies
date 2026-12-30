import { extrasEnabled, setExtras } from '../extras.js';
import { t } from '../language/index.js';
import { playSound } from '../sound/player.js';
import { h, icon } from './dom.js';

/** Switches potions and auras on and off for the next matches. */
export function extrasButton() {
  const button = h('button', { type: 'button', class: 'extras-button' });
  const render = () => {
    button.classList.toggle('off', !extrasEnabled());
    button.replaceChildren(icon('potion'), extrasEnabled() ? t().extras.on : t().extras.off);
  };
  button.addEventListener('click', () => {
    setExtras(!extrasEnabled());
    render();
    playSound('pick');
  });
  render();
  return button;
}
