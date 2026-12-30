import {
  AURAS, CHARACTERS, POTIONS, describeCommand, getCommand,
} from '../engine/characters.js';
import {
  RULES, availableCommands, inspectPlan, isCompletePlan, maxEnergy, suddenDeathDamage, trimPlan,
} from '../engine/engine.js';
import { playSound } from '../sound/player.js';
import { costLabel, h, icon } from './dom.js';
import { fighterNames } from './hud.js';

const REFUSALS = {
  energy: 'Not enough energy for that. Forward gives 1 back.',
  slots: 'There is no room for that in this round.',
  potion: 'You have only one potion.',
};

/** One row of slots. Commands that take two slots are drawn twice as wide. */
function slotRow({ character, potion }, plan, { onRemove, className = '' } = {}) {
  const cells = [];
  let used = 0;
  plan.forEach((id, index) => {
    const command = getCommand(character, id);
    const label = `Slot ${used + 1}: ${command.name}`;
    const content = [icon(command.kind === 'potion' ? potion : command.icon), h('span', {}, command.name)];
    const style = `grid-column: span ${command.slots}`;
    cells.push(onRemove
      ? h('button', { type: 'button', class: 'slot filled', style, 'aria-label': `${label}. Remove`, title: 'Remove', onclick: () => onRemove(index) }, ...content)
      : h('div', { class: 'slot filled', style, 'data-from': used, 'data-to': used + command.slots - 1 }, ...content));
    used += command.slots;
  });
  for (; used < RULES.slots; used += 1) cells.push(h('div', { class: 'slot' }, String(used + 1)));
  return h('div', { class: `slots ${className}` }, cells);
}

/** Tells what happened in a slot, e.g. "You use Sword: 4 damage. The Zombie uses Claws: miss." */
export function narrate(slot, state, seat) {
  const say = (who, you, others) => (who === seat ? `You ${you}` : `The ${CHARACTERS[state.fighters[who].character].name} ${others}`);
  const lines = slot.actions.flatMap((action, who) => (action.windup ? [say(who, 'wind up a big hit', 'winds up a big hit')] : []));
  slot.events.forEach((event) => {
    const { type, who, damage } = event;
    if (type === 'potion') {
      const name = POTIONS[event.potion].name.toLowerCase();
      lines.push(say(who, `drink a ${name}`, `drinks a ${name}`));
    }
    if (type === 'clash') lines.push('You bounce off each other');
    if (type === 'poison') lines.push(say(who, `lose ${damage} HP to poison`, `loses ${damage} HP to poison`));
    if (type === 'strike') {
      const { name } = getCommand(state.fighters[who].character, event.command);
      const outcome = {
        hit: `${damage} damage`, miss: 'miss', dodged: 'dodged', blocked: damage ? `blocked, ${damage} damage gets through` : 'blocked',
      }[event.result];
      lines.push(say(who, `use ${name}: ${outcome}`, `uses ${name}: ${outcome}`));
    }
  });
  return lines.length ? `${lines.join('. ')}.` : 'You both look for a better position.';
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
    const aura = AURAS[state.aura];
    return h(
      'p',
      { class: 'briefing' },
      aura ? h('span', {}, `${aura.name}: ${aura.description}`) : h('span', {}, `Fill five slots. ${computer ? 'The computer' : 'Your friend'} cannot see your plan.`),
      extra ? h('span', { class: 'warning' }, `Sudden death: both lose ${extra} HP after this round.`) : null,
      energy,
    );
  };

  return {
    element,

    /** Lets the player build a plan. Resolves once it is locked in. */
    plan(state, seat) {
      const fighter = state.fighters[seat];
      const rival = CHARACTERS[state.fighters[1 - seat].character].name;
      const { resource } = CHARACTERS[fighter.character];
      const distance = state.fighters[1].pos - state.fighters[0].pos;
      let plan = [];
      locked = false;

      const track = h('div');
      const energy = h('span', { class: 'energy' });
      const hint = h('p', { class: 'hint', role: 'status' });
      const ready = h('button', { type: 'button', class: 'primary' }, 'Ready');
      const clear = h('button', { type: 'button' }, 'Clear');
      status = h('p', { class: 'peer', role: 'status' });

      const describe = (command) => (command.kind === 'potion'
        ? `${POTIONS[fighter.potion].name}. ${POTIONS[fighter.potion].description}` : describeCommand(command));

      const buttons = availableCommands(fighter).map((command, index) => {
        const button = h(
          'button',
          { type: 'button', class: 'command', title: describe(command) },
          icon(command.kind === 'potion' ? fighter.potion : command.icon),
          h('span', { class: 'name' }, command.name),
          h('span', { class: 'cost' }, costLabel(command), command.slots > 1 ? `, ${command.slots} slots` : ''),
          h('kbd', { 'aria-hidden': 'true' }, String(index + 1)),
        );
        button.addEventListener('click', () => add(command));
        button.addEventListener('pointerenter', () => { hint.textContent = describe(command); });
        button.addEventListener('focus', () => { hint.textContent = describe(command); });
        return { command, button };
      });

      function render() {
        track.replaceChildren(slotRow(fighter, plan, { onRemove: locked ? null : remove }));
        const left = inspectPlan(fighter, plan).energy;
        energy.textContent = `${resource} left: ${left} of ${maxEnergy(fighter)}`;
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
          hint.textContent = REFUSALS[reason];
        }
        render();
      }

      function remove(index) {
        if (index < 0) return;
        playSound('drop');
        plan = trimPlan(fighter, plan.filter((_, i) => i !== index));
        render();
      }

      hint.textContent = distance === 1 ? 'You stand right next to each other.' : `The ${rival} is ${distance} tiles away.`;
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
          status.textContent = computer ? 'Locked in.' : 'Locked in. Waiting for your friend…';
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
      if (status && !locked) status.textContent = 'Your friend is ready.';
    },

    /** Shows both plans while the round is played. */
    watch(state, plans, seat) {
      const names = fighterNames(state, seat);
      const story = h('p', { class: 'story', role: 'status' });
      const rows = plans.map((plan, who) => slotRow(state.fighters[who], plan, { className: 'playing' }));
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
      const again = h('button', { type: 'button', class: 'primary' }, 'Play again');
      element.className = 'planner result';
      element.replaceChildren(h('h2', { role: 'status' }, title), h('p', {}, text), h('div', { class: 'actions' }, again, onLeave ? h('button', { type: 'button', onclick: onLeave }, 'Back to menu') : null));
      return new Promise((resolve) => { again.addEventListener('click', resolve, { once: true }); });
    },

    stop() {
      stopKeys();
    },
  };
}
