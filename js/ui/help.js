import {
  AURAS, CHARACTERS, CHARACTER_IDS, POTIONS,
} from '../engine/characters.js';
import { RULES } from '../engine/engine.js';
import { t } from '../language/index.js';
import { h, icon } from './dom.js';
import { commandList } from './select.js';

const items = (texts) => texts.map((text) => h('li', {}, text));

const buffList = (buffs, texts, picture) => h('ul', { class: 'commands' }, Object.values(buffs).map((buff) => h(
  'li',
  {},
  icon(picture(buff.id)),
  h('div', {}, h('strong', {}, texts[buff.id].name), h('p', {}, texts[buff.id].effect(buff, { you: true }))),
)));

export const auraIcon = (id) => (id === 'stone' ? 'armor' : id);

/** Opens the rules. All numbers come from the engine, so they cannot get outdated. */
export function openHelp() {
  const {
    help, menu, potions, auras, fighters, hp, resource,
  } = t();
  const dialog = h(
    'dialog',
    { class: 'help', 'aria-labelledby': 'help-title' },
    h('form', { method: 'dialog' }, h('h2', { id: 'help-title' }, menu.howToPlay), h('button', { type: 'submit' }, help.close)),
    h('ol', {}, items(help.steps(RULES))),
    h('h3', {}, help.tipsTitle),
    h('ul', {}, items(help.tips(RULES))),
    h('h3', {}, help.drawTitle),
    h('p', {}, help.draw),
    h('p', { class: 'small' }, help.extras),
    h('h3', {}, help.potionsTitle),
    h('p', {}, help.potions),
    buffList(POTIONS, potions, (id) => id),
    h('h3', {}, help.aurasTitle),
    h('p', {}, help.auras),
    buffList(AURAS, auras, auraIcon),
    h('h3', {}, help.fightersTitle),
    CHARACTER_IDS.map((id) => {
      const character = CHARACTERS[id];
      return h(
        'details',
        {},
        h('summary', {}, `${fighters[id].name}: ${hp(character.hp)}, ${resource(character.energy, character.resource)}`),
        h('p', {}, fighters[id].bio),
        commandList(id),
      );
    }),
  );
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}
