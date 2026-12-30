import { AURAS, CHARACTERS, POTIONS } from '../engine/characters.js';
import { maxHp } from '../engine/engine.js';
import { t } from '../language/index.js';
import { h, icon } from './dom.js';
import { auraIcon } from './help.js';

/** What a player is called on the screen: their name, or else their fighter. */
export function playerLabel({ you, character, name }) {
  const label = name || t().fighters[character].name;
  return you ? t().story.you(label) : label;
}

/** Bars and status of both fighters, drawn on top of the arena. */
export function createHud(people) {
  const sides = people.map((person, who) => {
    const fill = h('div', { class: 'fill' });
    const lost = h('div', { class: 'lost' });
    const number = h('span', { class: 'number' });
    const side = {
      name: h('strong', {}, playerLabel(person)), fill, lost, number, energy: h('div', { class: 'pips' }), status: h('div', { class: 'status' }),
    };
    side.element = h('div', { class: `side side-${who}` }, side.name, h('div', { class: 'bar' }, lost, fill, number), h('div', { class: 'below' }, side.energy, side.status));
    return side;
  });
  const round = h('strong');
  const element = h('div', { class: 'hud' }, sides[0].element, h('div', { class: 'round' }, round), sides[1].element);

  function setFighter(who, fighter) {
    const { fill, lost, number, energy, status } = sides[who];
    const hp = Math.max(0, fighter.hp);
    const share = `${(hp / maxHp(fighter)) * 100}%`;
    fill.style.width = share;
    lost.style.width = share;
    fill.classList.toggle('low', hp / maxHp(fighter) <= 0.3);
    number.textContent = `${hp}/${maxHp(fighter)}`;
    const { resource } = CHARACTERS[fighter.character];
    const left = t().resourceOf(fighter.energy, fighter.maxEnergy, resource);
    const potion = t().potions[fighter.potion];
    const aura = t().auras[fighter.aura];
    energy.setAttribute('role', 'img');
    energy.setAttribute('aria-label', left);
    energy.title = left;
    energy.classList.toggle('mana', resource === 'mana');
    energy.replaceChildren(...Array.from({ length: fighter.maxEnergy }, (_, i) => h('i', { class: i < fighter.energy ? 'on' : '' })));
    status.replaceChildren(...[
      fighter.poison > 0 && h('span', { class: 'chip', title: t().story.poisoned(fighter.poison) }, icon('poison'), String(fighter.poison)),
      potion && h('span', { class: 'chip', title: `${potion.name}: ${potion.effect(POTIONS[fighter.potion])}` }, icon(fighter.potion)),
      aura && h('span', { class: 'chip aura', title: `${aura.name}: ${aura.effect(AURAS[fighter.aura], people[who])}` }, icon(auraIcon(fighter.aura)), h('span', { class: 'aura-name' }, aura.short)),
    ].filter(Boolean));
  }

  return {
    element,
    setFighter,
    setRound(state) {
      round.textContent = t().story.round(state.round);
      state.fighters.forEach((fighter, who) => setFighter(who, fighter));
    },
  };
}
