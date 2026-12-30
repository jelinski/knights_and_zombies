import {
  AURAS, CHARACTERS, CHARACTER_IDS, POTIONS,
} from '../engine/characters.js';
import { RULES } from '../engine/engine.js';
import { h, icon } from './dom.js';
import { commandList } from './select.js';

let dialog = null;

const buffList = (buffs, picture) => h('ul', { class: 'commands' }, Object.values(buffs).map((buff) => h(
  'li',
  {},
  icon(picture(buff.id)),
  h('div', {}, h('strong', {}, buff.name), h('p', {}, buff.description)),
)));

export const auraIcon = (id) => (id === 'stone' ? 'armor' : id);

/** Opens the rules. All numbers come from the engine, so they cannot get outdated. */
export function openHelp() {
  if (!dialog) {
    dialog = h(
      'dialog',
      { class: 'help', 'aria-labelledby': 'help-title' },
      h('form', { method: 'dialog' }, h('h2', { id: 'help-title' }, 'How to play'), h('button', { type: 'submit' }, 'Close')),
      h(
        'ol',
        {},
        h('li', {}, `Every round you and your opponent each plan ${RULES.slots} slots in secret.`),
        h('li', {}, 'When both are ready, the plans play out at the same time, slot by slot.'),
        h('li', {}, 'Bring your opponent down to 0 HP to win. If you fall together, it is a draw.'),
      ),
      h('h3', {}, 'Good to know'),
      h(
        'ul',
        {},
        h('li', {}, 'In each slot everybody moves first and strikes second. Step back in time and a sword hits only air.'),
        h('li', {}, `Attacks and blocks cost energy (mana for the Mage). Forward gives 1 back, and every new round gives ${RULES.energyPerRound}.`),
        h('li', {}, 'Block and Leap back protect you only in the slot they are played.'),
        h('li', {}, 'If both step on the same tile, you bounce off each other.'),
        h('li', {}, `From round ${RULES.suddenDeathRound} on, sudden death hurts both fighters after each round, a bit more every time.`),
      ),
      h('h3', {}, 'Potions'),
      h('p', {}, 'Everybody starts with one random potion. Drinking it takes one slot.'),
      buffList(POTIONS, (id) => id),
      h('h3', {}, 'Auras'),
      h('p', {}, 'From round 2 on, each round has a random aura that affects both fighters.'),
      buffList(AURAS, auraIcon),
      h('h3', {}, 'Fighters'),
      CHARACTER_IDS.map((id) => {
        const character = CHARACTERS[id];
        return h(
          'details',
          {},
          h('summary', {}, `${character.name}: ${character.hp} HP, ${character.energy} ${character.resource.toLowerCase()}`),
          h('p', {}, character.bio),
          commandList(id),
        );
      }),
    );
    dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
    document.body.append(dialog);
  }
  dialog.showModal();
}
