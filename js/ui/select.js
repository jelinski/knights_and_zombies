import { LEVELS } from '../computer.js';
import { CHARACTERS, CHARACTER_IDS } from '../engine/characters.js';
import { fighterPortrait } from '../art/fighters.js';
import { commandName, t } from '../language/index.js';
import { MAX_NAME_LENGTH, cleanName } from '../player-name.js';
import { recall, remember } from '../storage.js';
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
      h('strong', {}, commandName(id, command.id)),
      h('span', { class: 'cost' }, command.cost ? t().resource(costLabel(command), resource) : costLabel(command)),
      h('p', {}, t().describe(command)),
    ),
  )));
}

function levelPicker(computer) {
  const { difficulty, levels } = t().select;
  return h('div', { class: 'levels', role: 'radiogroup', 'aria-label': difficulty }, h('span', {}, difficulty), Object.keys(LEVELS).map((id) => h(
    'label',
    { class: 'level' },
    h('input', { type: 'radio', name: 'level', value: id, class: 'visually-hidden', checked: id === computer.level, onchange: () => computer.setLevel(id) }),
    levels[id],
  )));
}

function nameInput(fixedName) {
  return h('input', {
    type: 'text',
    value: fixedName ?? cleanName(recall('name')),
    disabled: fixedName !== undefined,
    placeholder: t().select.optional,
    maxlength: MAX_NAME_LENGTH,
    autocomplete: 'off',
    autocapitalize: 'words',
    spellcheck: 'false',
    enterkeyhint: 'done',
    oninput: (event) => remember('name', cleanName(event.target.value)),
    onkeydown: (event) => { if (event.key === 'Enter') event.target.blur(); },
  });
}

/**
 * Lets the player choose a name, a fighter, and how good the computer is.
 * @param computer  if given, the opponent is the computer with these settings
 * @param onLeave   if given, there is a button that calls it to go back to the menu
 * @param fixedName if given, the player has this name and cannot change it
 * @returns {{choice, peerIsReady}} choice resolves with { fighter, name }
 */
export function chooseFighter(root, { computer, onLeave, fixedName }) {
  const texts = t().select;
  let chosen = CHARACTER_IDS[0];
  const name = nameInput(fixedName);
  const status = h('p', { class: 'notice', role: 'status' });
  const detail = h('div', { class: 'detail' });
  const confirm = h('button', { type: 'button', class: 'primary' });
  const leave = onLeave ? h('button', { type: 'button', onclick: onLeave }, t().menu.back) : null;

  const cards = CHARACTER_IDS.map((id) => {
    const { hp, energy, resource } = CHARACTERS[id];
    return h(
      'label',
      { class: 'card' },
      h('input', { type: 'radio', name: 'fighter', value: id, class: 'visually-hidden', checked: id === chosen, onchange: () => pick(id) }),
      fighterPortrait(id),
      h('strong', {}, t().fighters[id].name),
      h('span', {}, t().hp(hp)),
      h('span', {}, t().resource(energy, resource)),
    );
  });

  function pick(id) {
    chosen = id;
    detail.replaceChildren(
      h('h2', {}, t().fighters[id].name),
      h('p', { class: 'subtitle' }, texts.about(id)),
      h('p', {}, t().fighters[id].bio),
      commandList(id),
    );
    confirm.textContent = texts.confirm(id);
  }
  pick(chosen);

  const settings = h('div', { class: 'settings' }, h('label', { class: 'player-name' }, h('span', {}, texts.name), name), computer ? levelPicker(computer) : null);
  const section = h('section', { class: 'select' }, h('h1', {}, texts.title), settings, h('div', { class: 'cards', role: 'radiogroup', 'aria-label': texts.fighters }, cards), detail, h('div', { class: 'confirm' }, status, leave, confirm));
  show(root, section);

  return {
    choice: new Promise((resolve) => {
      confirm.addEventListener('click', () => {
        section.classList.add('locked');
        section.querySelectorAll('input').forEach((input) => { input.disabled = true; });
        confirm.disabled = true;
        status.textContent = computer ? texts.preparing : texts.waiting;
        resolve({ fighter: chosen, name: cleanName(name.value) });
      }, { once: true });
    }),
    peerIsReady() {
      if (!confirm.disabled) status.textContent = texts.friendIsReady;
    },
  };
}
