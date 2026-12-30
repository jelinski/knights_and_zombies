import {
  AURAS, CHARACTERS, POTIONS, getCommand,
} from '../engine/characters.js';
import {
  RULES, availableCommands, inspectPlan, isCompletePlan, suddenDeathDamage, trimPlan,
} from '../engine/engine.js';
import { commandName, t } from '../language/index.js';
import { playSound } from '../sound/player.js';
import { costLabel, h, icon } from './dom.js';
import { auraIcon } from './help.js';
import { playerLabel } from './hud.js';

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
export function narrate(slot, people) {
  const { story } = t();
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
 * @param people    both players: { you, character, name }
 * @param computer  the opponent is the computer
 */
export function createPlanner({ people, computer = false }) {
  const element = h('div', { class: 'planner' });
  let stopKeys = () => {};
  let status = null;
  let locked = false;

  const heading = (state, energy) => {
    const extra = suddenDeathDamage(state.round);
    const { fill, suddenDeath } = t().plan;
    const auras = state.fighters.map(({ aura }, who) => (
      aura && h('span', { class: 'aura-effect' }, icon(auraIcon(aura)), t().auras[aura].effect(AURAS[aura], people[who]))
    )).filter(Boolean);
    return h(
      'p',
      { class: 'briefing' },
      auras.length ? auras : h('span', {}, fill(RULES.slots, computer)),
      extra ? h('span', { class: 'warning' }, suddenDeath(extra)) : null,
      energy,
    );
  };

  return {
    element,

    /** Potions and auras are being drawn. */
    prepare() {
      element.className = 'planner';
      element.replaceChildren(h('p', { class: 'story' }, t().drawing.hint));
    },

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
        energy.textContent = texts.left(left, fighter.maxEnergy, resource);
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

      hint.textContent = texts.distance(people[1 - seat], distance);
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
    watch(state, plans) {
      const story = h('p', { class: 'story', role: 'status' });
      const rows = plans.map((plan, who) => slotRow(state.fighters[who], who, plan, { className: 'playing' }));
      element.className = 'planner watching';
      element.replaceChildren(...rows.flatMap((row, who) => [h('p', { class: 'owner' }, playerLabel(people[who])), row]), story);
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

    /**
     * Shows the result. Resolves when the player wants another match.
     * @param ended  fails when the other player leaves. Then the result stays, but there is no other match.
     */
    result(title, text, { onLeave, ended }) {
      const again = h('button', { type: 'button', class: 'primary' }, t().result.again);
      ended.catch(() => again.replaceWith(h('p', { class: 'notice', role: 'status' }, t().menu.friendLeft)));
      element.className = 'planner result';
      element.replaceChildren(h('h2', { role: 'status' }, title), h('p', {}, text), h('div', { class: 'actions' }, again, h('button', { type: 'button', onclick: onLeave }, t().menu.back)));
      return new Promise((resolve) => { again.addEventListener('click', resolve, { once: true }); });
    },

    stop() {
      stopKeys();
    },
  };
}
