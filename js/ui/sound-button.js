import { t } from '../language/index.js';
import { SOUND_MODES, playSound, setSoundMode, soundMode } from '../sound/player.js';
import { h, icon } from './dom.js';

const ICONS = { all: 'soundAll', effects: 'soundEffects', off: 'soundOff' };

/**
 * Switches between all sound, effects without music, and silence.
 * @param text  show the current choice in words too
 */
export function soundButton({ text = false } = {}) {
  const button = h('button', { type: 'button', class: 'sound-button' });
  const render = () => {
    const label = t().sound[soundMode()];
    button.replaceChildren(icon(ICONS[soundMode()]), ...(text ? [label] : []));
    if (text) return;
    button.setAttribute('aria-label', label);
    button.title = label;
  };
  button.addEventListener('click', () => {
    setSoundMode(SOUND_MODES[(SOUND_MODES.indexOf(soundMode()) + 1) % SOUND_MODES.length]);
    render();
    playSound('pick');
  });
  render();
  return button;
}
