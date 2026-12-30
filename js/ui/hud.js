import { AURAS, CHARACTERS, POTIONS } from '../engine/characters.js';
import { maxEnergy, maxHp } from '../engine/engine.js';
import { h, icon } from './dom.js';
import { auraIcon } from './help.js';

/** Names of both fighters as seen by the player in this seat. */
export function fighterNames(state, seat) {
  return state.fighters.map(({ character }, who) => {
    const { name } = CHARACTERS[character];
    return who === seat ? `${name} (you)` : name;
  });
}

/** Bars and status of both fighters, drawn on top of the arena. */
export function createHud() {
  const sides = [0, 1].map((who) => {
    const fill = h('div', { class: 'fill' });
    const lost = h('div', { class: 'lost' });
    const number = h('span', { class: 'number' });
    const side = {
      name: h('strong'), fill, lost, number, energy: h('div', { class: 'pips' }), status: h('div', { class: 'status' }),
    };
    side.element = h('div', { class: `side side-${who}` }, side.name, h('div', { class: 'bar' }, lost, fill, number), h('div', { class: 'below' }, side.energy, side.status));
    return side;
  });
  const round = h('strong');
  const aura = h('span', { class: 'aura' });
  const element = h('div', { class: 'hud' }, sides[0].element, h('div', { class: 'round' }, round, aura), sides[1].element);

  function setFighter(who, fighter) {
    const { fill, lost, number, energy, status } = sides[who];
    const hp = Math.max(0, fighter.hp);
    const share = `${(hp / maxHp(fighter)) * 100}%`;
    fill.style.width = share;
    lost.style.width = share;
    fill.classList.toggle('low', hp / maxHp(fighter) <= 0.3);
    number.textContent = `${hp}/${maxHp(fighter)}`;
    const { resource } = CHARACTERS[fighter.character];
    energy.setAttribute('role', 'img');
    energy.setAttribute('aria-label', `${resource} ${fighter.energy} of ${maxEnergy(fighter)}`);
    energy.title = `${resource} ${fighter.energy} of ${maxEnergy(fighter)}`;
    energy.classList.toggle('mana', resource === 'Mana');
    energy.replaceChildren(...Array.from({ length: maxEnergy(fighter) }, (_, i) => h('i', { class: i < fighter.energy ? 'on' : '' })));
    status.replaceChildren(...[
      fighter.poison > 0 && h('span', { class: 'chip', title: `Poisoned for ${fighter.poison} more slots` }, icon('poison'), String(fighter.poison)),
      fighter.potion && h('span', { class: 'chip', title: `${POTIONS[fighter.potion].name}: ${POTIONS[fighter.potion].description}` }, icon(fighter.potion)),
    ].filter(Boolean));
  }

  return {
    element,
    setFighter,
    setRound(state, seat) {
      round.textContent = `Round ${state.round}`;
      const current = AURAS[state.aura];
      aura.replaceChildren(...(current ? [icon(auraIcon(current.id)), current.name.replace('Aura of ', '')] : []));
      aura.title = current ? current.description : '';
      fighterNames(state, seat).forEach((name, who) => { sides[who].name.textContent = name; });
      state.fighters.forEach((fighter, who) => setFighter(who, fighter));
    },
  };
}
