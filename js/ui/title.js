import { CHARACTER_IDS } from '../engine/characters.js';
import { fighterPortrait } from '../art/fighters.js';
import { playMusic } from '../sound/player.js';
import { h, show } from './dom.js';
import { openHelp } from './help.js';
import { soundButton } from './sound-button.js';

/**
 * The first screen.
 * @param message  what is going on, e.g. waiting for the other player
 * @param actions  extra elements, usually the buttons to connect
 */
export function showTitle(root, { message, actions = [], error = false }) {
  playMusic('menu');
  show(root, h(
    'section',
    { class: 'title' },
    h('h1', {}, 'Knights & Zombies'),
    h('p', { class: 'tagline' }, 'Plan five moves in secret, then watch them collide. Duel a friend or the computer.'),
    h('div', { class: 'parade' }, CHARACTER_IDS.map((id, i) => fighterPortrait(id, { flip: i > 2 }))),
    message ? h('p', { class: error ? 'notice error' : 'notice', role: 'status' }, message) : null,
    h('div', { class: 'actions' }, ...actions, h('button', { type: 'button', onclick: openHelp }, 'How to play'), soundButton({ text: true })),
    h('p', { class: 'credits' }, 'Vibe coded with ', h('a', { href: 'https://claude.com/claude-code', target: '_blank', rel: 'noopener' }, 'Claude Code')),
  ));
}
