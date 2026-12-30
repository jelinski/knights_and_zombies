import { CHARACTERS, CHARACTER_IDS, describeCommand } from '../engine/characters.js';
import { fighterPortrait } from '../art/fighters.js';
import { costLabel, h, icon, show } from './dom.js';

export function commandList(id) {
  const { commands, resource } = CHARACTERS[id];
  return h('ul', { class: 'commands' }, commands.filter((command) => command.kind !== 'move').map((command) => h(
    'li',
    {},
    icon(command.icon),
    h(
      'div',
      {},
      h('strong', {}, command.name),
      h('span', { class: 'cost' }, command.cost ? `${costLabel(command)} ${resource.toLowerCase()}` : 'free'),
      h('p', {}, describeCommand(command)),
    ),
  )));
}

/** Lets the player choose a fighter. Resolves with its id. */
export function chooseFighter(root, { peerReady }) {
  let chosen = CHARACTER_IDS[0];
  const status = h('p', { class: 'notice', role: 'status' }, peerReady ? 'Your friend has already chosen.' : '');
  const detail = h('div', { class: 'detail' });
  const confirm = h('button', { type: 'button', class: 'primary' });

  const cards = CHARACTER_IDS.map((id) => {
    const { name, hp, energy, resource } = CHARACTERS[id];
    return h(
      'label',
      { class: 'card' },
      h('input', { type: 'radio', name: 'fighter', value: id, class: 'visually-hidden', checked: id === chosen, onchange: () => pick(id) }),
      fighterPortrait(id),
      h('strong', {}, name),
      h('span', {}, `${hp} HP`),
      h('span', {}, `${energy} ${resource.toLowerCase()}`),
    );
  });

  function pick(id) {
    chosen = id;
    const { name, title, bio, arena } = CHARACTERS[id];
    detail.replaceChildren(
      h('h2', {}, name),
      h('p', { class: 'subtitle' }, `${title}. Home arena: ${arena}.`),
      h('p', {}, bio),
      commandList(id),
    );
    confirm.textContent = `Fight as the ${name}`;
  }
  pick(chosen);

  const section = h('section', { class: 'select' }, h('h1', {}, 'Choose your fighter'), h('div', { class: 'cards', role: 'radiogroup', 'aria-label': 'Fighters' }, cards), detail, h('div', { class: 'confirm' }, status, confirm));
  show(root, section);

  return {
    choice: new Promise((resolve) => {
      confirm.addEventListener('click', () => {
        section.classList.add('locked');
        section.querySelectorAll('input').forEach((input) => { input.disabled = true; });
        confirm.disabled = true;
        status.textContent = 'Waiting for your friend to choose…';
        resolve(chosen);
      }, { once: true });
    }),
    peerIsReady() {
      if (!confirm.disabled) status.textContent = 'Your friend has already chosen.';
    },
  };
}
