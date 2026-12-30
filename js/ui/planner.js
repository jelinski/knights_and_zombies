import {
  AURAS, CHARACTERS, POTIONS, getCommand,
} from '../engine/characters.js';
import {
  RULES, availableCommands, inspectPlan, isCompletePlan, maxEnergy, suddenDeathDamage, trimPlan,
} from '../engine/engine.js';
import { commandName, t } from '../language/index.js';
import { playSound } from '../sound/player.js';
import { costLabel, h, icon } from './dom.js';
import { fighterNames } from './hud.js';

/** Icons are painted for the fighter on the left, who faces right. The one on the right gets them mirrored. */
function commandIcon(command, { potion }, seat) {
  if (command.kind === 'potion') return icon(potion);
  return icon(command.icon, seat === 1 ? 'icon mirrored' : 'icon');
}

/** One row of slots. Commands that take two slots are drawn twice as wide. */
function slotRow(fighter, seat, plan, { onRemove, className = '' } = {}) {
  const cells = [];
  let used = 0;
  plan.forEach((id, index) => {
    const command = getCommand(fighter.character, id);
    const name = commandName(fighter.character, id);
    const content = [commandIcon(command, fighter, seat), h('span', {}, name)];
    const style = `grid-column: span ${command.slots}`;
    cells.push(onRemove
      ? h('button', { type: 'button', class: 'slot filled', style, 'aria-label': `${t().plan.slot(used + 1, name)}. ${t().plan.remove}`, title: t().plan.remove, onclick: () => onRemove(index) }, ...content)
      : h('div', { class: 'slot filled', style, 'data-from': used, 'data-to': used + command.slots - 1 }, ...content));
    used += command.slots;
  });
  for (; used < RULES.slots; used += 1) cells.push(h('div', { class: 'slot' }, String(used + 1)));
  return h('div', { class: `slots ${className}` }, cells);
}

/** Tells what happened in a slot, e.g. "You use Sword: 3 damage. The Zombie uses Claws: miss." */
export function narrate(slot, state, seat) {
  const { story } = t();
  const people = state.fighters.map(({ character }, who) => ({ you: who === seat, character }));
  const lines = people.filter((_, who) => slot.actions[who].windup).map(story.windup);
  slot.events.forEach((event) => {
    const person = people[event.who];
    if (event.type === 'potion') lines.push(story.drink(person, event.potion));
    if (event.type === 'clash') lines.push(story.clash);
    if (event.type === 'poison') lines.push(story.poison(person, event.damage));
    if (event.type === 'strike') lines.push(story.strike(person, event.command, event.result, event.damage));
  });
  return `${(lines.length ? lines : [story.nothing]).join('. ')}.`;
}

/**
 * The panel below the arena: planning, watching and the result.
 * @param computer  the opponent is the computer
 */
export function createPlanner({ computer = false } = {}) {
  const element = h('div', { class: 'planner' });
  let stopKeys = () => {};
  let status = null;
  let locked = false;

  const heading = (state, energy) => {
    const extra = suddenDeathDamage(state.round);
    const aura = t().auras[state.aura];
    const { fill, suddenDeath } = t().plan;
    return h(
      'p',
      { class: 'briefing' },
      h('span', {}, aura ? `${aura.name}: ${aura.effect(AURAS[state.aura])}` : fill(RULES.slots, computer)),
      extra ? h('span', { class: 'warning' }, suddenDeath(extra)) : null,
      energy,
    );
  };

  return {
    element,

    /** Lets the player build a plan. Resolves once it is locked in. */
    plan(state, seat) {
      const fighter = state.fighters[seat];
      const texts = t().plan;
      const { resource } = CHARACTERS[fighter.character];
      const distance = state.fighters[1].pos - state.fighters[0].pos;
      let plan = [];
      locked = false;

      const track = h('div');
      const energy = h('span', { class: 'energy' });
      const hint = h('p', { class: 'hint', role: 'status' });
      const ready = h('button', { type: 'button', class: 'primary' }, texts.ready);
      const clear = h('button', { type: 'button' }, texts.clear);
      status = h('p', { class: 'peer', role: 'status' });

      const describe = (command) => {
        if (command.kind !== 'potion') return t().describe(command);
        const { name, effect } = t().potions[fighter.potion];
        return `${name}. ${effect(POTIONS[fighter.potion])}`;
      };

      const buttons = availableCommands(fighter).map((command, index) => {
        const button = h(
          'button',
          { type: 'button', class: 'command', title: describe(command) },
          commandIcon(command, fighter, seat),
          h('span', { class: 'name' }, commandName(fighter.character, command.id)),
          h('span', { class: 'cost' }, costLabel(command), command.slots > 1 ? `, ${t().slots(command.slots)}` : ''),
          h('kbd', { 'aria-hidden': 'true' }, String(index + 1)),
        );
        button.addEventListener('click', () => add(command));
        button.addEventListener('pointerenter', () => { hint.textContent = describe(command); });
        button.addEventListener('focus', () => { hint.textContent = describe(command); });
        return { command, button };
      });

      function render() {
        track.replaceChildren(slotRow(fighter, seat, plan, { onRemove: locked ? null : remove }));
        const left = inspectPlan(fighter, plan).energy;
        energy.textContent = texts.left(left, maxEnergy(fighter), resource);
        buttons.forEach(({ command, button }) => {
          button.setAttribute('aria-disabled', String(locked || !inspectPlan(fighter, [...plan, command.id]).ok));
        });
        ready.disabled = locked || !isCompletePlan(fighter, plan);
        clear.disabled = locked || plan.length === 0;
      }

      function add(command) {
        if (locked) return;
        const next = [...plan, command.id];
        const { ok, reason } = inspectPlan(fighter, next);
        if (ok) {
          plan = next;
          hint.textContent = describe(command);
          playSound('pick');
        } else {
          playSound('refuse');
          hint.textContent = texts.refusals[reason](resource);
        }
        render();
      }

      function remove(index) {
        if (index < 0) return;
        playSound('drop');
        plan = trimPlan(fighter, plan.filter((_, i) => i !== index));
        render();
      }

      hint.textContent = texts.distance(state.fighters[1 - seat].character, distance);
      clear.addEventListener('click', () => { playSound('drop'); plan = []; render(); });
      render();
      element.className = 'planner planning';
      element.replaceChildren(
        heading(state, energy),
        track,
        h('div', { class: 'palette' }, buttons.map(({ button }) => button)),
        h('div', { class: 'footer' }, h('div', { class: 'talk' }, hint, status), clear, ready),
      );

      return new Promise((resolve) => {
        const lock = () => {
          if (locked || !isCompletePlan(fighter, plan)) return;
          locked = true;
          playSound('ready');
          stopKeys();
          render();
          element.classList.add('locked');
          status.textContent = computer ? texts.locked : texts.lockedWaiting;
          resolve(plan);
        };
        const onKey = (event) => {
          if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
          const entry = buttons[Number(event.key) - 1];
          if (entry) add(entry.command);
          else if (event.key === 'Backspace') remove(plan.length - 1);
          else if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) lock();
        };
        stopKeys();
        document.addEventListener('keydown', onKey);
        stopKeys = () => document.removeEventListener('keydown', onKey);
        ready.addEventListener('click', lock);
      });
    },

    peerIsReady() {
      if (status && !locked) status.textContent = t().plan.friendIsReady;
    },

    /** Shows both plans while the round is played. */
    watch(state, plans, seat) {
      const names = fighterNames(state, seat);
      const story = h('p', { class: 'story', role: 'status' });
      const rows = plans.map((plan, who) => slotRow(state.fighters[who], who, plan, { className: 'playing' }));
      element.className = 'planner watching';
      element.replaceChildren(...rows.flatMap((row, who) => [h('p', { class: 'owner' }, names[who]), row]), story);
      return (index, text) => {
        story.textContent = text;
        element.querySelectorAll('.slot').forEach((cell) => {
          const from = Number(cell.dataset.from);
          const to = Number(cell.dataset.to);
          cell.classList.toggle('active', index >= from && index <= to);
          cell.classList.toggle('done', index > to);
        });
      };
    },

    /** Shows the result. Resolves when the player wants another match. */
    result(title, text, onLeave) {
      const again = h('button', { type: 'button', class: 'primary' }, t().result.again);
      element.className = 'planner result';
      element.replaceChildren(h('h2', { role: 'status' }, title), h('p', {}, text), h('div', { class: 'actions' }, again, onLeave ? h('button', { type: 'button', onclick: onLeave }, t().menu.back) : null));
      return new Promise((resolve) => { again.addEventListener('click', resolve, { once: true }); });
    },

    stop() {
      stopKeys();
    },
  };
}
