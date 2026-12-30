import { CHARACTER_IDS } from '../engine/characters.js';
import { fighterPortrait } from '../art/fighters.js';
import { t } from '../language/index.js';
import { playMusic } from '../sound/player.js';
import { h, show } from './dom.js';
import { extrasButton } from './extras-button.js';
import { openHelp } from './help.js';
import { languagePicker } from './language-picker.js';
import { soundButton } from './sound-button.js';

/**
 * The first screen.
 * @param message  what is going on, e.g. waiting for the other player
 * @param actions  extra elements, usually the buttons to connect
 * @param onLanguage  if given, the player can change settings. A new language calls this.
 */
export function showTitle(root, {
  message, actions = [], error = false, onLanguage,
}) {
  const { title, menu } = t();
  playMusic('menu');
  show(root, h(
    'section',
    { class: 'title' },
    onLanguage ? languagePicker(onLanguage) : null,
    h('h1', {}, title),
    h('p', { class: 'tagline' }, menu.tagline),
    h('div', { class: 'parade' }, CHARACTER_IDS.map((id, i) => fighterPortrait(id, { flip: i > 2 }))),
    message ? h('p', { class: error ? 'notice error' : 'notice', role: 'status' }, message) : null,
    h('div', { class: 'actions' }, ...actions, h('button', { type: 'button', onclick: openHelp }, menu.howToPlay), onLanguage ? extrasButton() : null, soundButton({ text: true })),
    h('p', { class: 'credits' }, menu.madeWith, h('a', { href: 'https://claude.com/claude-code', target: '_blank', rel: 'noopener' }, 'Claude Code')),
  ));
}
