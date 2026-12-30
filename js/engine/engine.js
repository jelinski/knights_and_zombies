/**
 * The state machine that plays a match. It is pure and deterministic: both
 * browsers feed it the same seed and the same plans and get the same result,
 * so only the plans have to travel over the network.
 *
 * Every slot is resolved in this order:
 *   1. potions are drunk
 *   2. both fighters move at the same time
 *   3. poison hurts
 *   4. both fighters strike at the same time
 *   5. pushes and pulls move the targets
 */
import {
  AURAS, CHARACTERS, EXTRAS_DRAW, POTIONS, POTION_COMMAND, getCommand,
} from './characters.js';
import { nextRandom } from './rng.js';

export const RULES = {
  slots: 5,
  tiles: 6,
  start: [1, 4],
  energyPerRound: 2,
  suddenDeathRound: 5,
};

export const DRAW = 'draw';

const clampTile = (tile) => Math.max(0, Math.min(RULES.tiles - 1, tile));
const other = (who) => 1 - who;

/* ------------------------------------------------------------------ match */

/** Picks something from a list with the random numbers of the match. */
function pick(state, list) {
  const { state: rng, value } = nextRandom(state.rng);
  state.rng = rng;
  return list[Math.floor(value * list.length)];
}

/**
 * Every player draws on their own: a potion, an aura or nothing. An aura is gone
 * after its round. A potion stays until it is drunk or replaced by a new one.
 */
function drawExtras(state) {
  if (!state.extras) return;
  state.kept = state.fighters.map((fighter) => fighter.potion);
  state.drew = state.fighters.map(() => pick(state, EXTRAS_DRAW));
  state.fighters.forEach((fighter, who) => {
    const drawn = state.drew[who];
    if (drawn?.kind === 'potion') fighter.potion = drawn.id;
    fighter.aura = drawn?.kind === 'aura' ? drawn.id : null;
    const extra = AURAS[fighter.aura]?.energy ?? 0;
    fighter.maxEnergy = CHARACTERS[fighter.character].energy + extra;
    fighter.energy += extra;
  });
}

/**
 * @param extras  play with potions and auras
 *
 * State fields:
 *   drew      what each player drew before this round, see EXTRAS_DRAW
 *   kept      the potion each player still had before that (id or null)
 *   fighters  character, hp, energy, maxEnergy (in this round), pos, poison
 *             (ticks left), potion and aura (ids or null)
 */
export function createMatch({ characters, seed, extras = true }) {
  const state = {
    round: 1, rng: seed | 0, background: null, extras, drew: [null, null], kept: [null, null], winner: null,
  };
  // A fair coin decides whose home arena is used.
  state.background = pick(state, characters);
  state.fighters = characters.map((id, who) => ({
    character: id,
    hp: CHARACTERS[id].hp,
    energy: CHARACTERS[id].energy,
    maxEnergy: CHARACTERS[id].energy,
    pos: RULES.start[who],
    poison: 0,
    potion: null,
    aura: null,
  }));
  drawExtras(state);
  return state;
}

/** The state of a new round the way it was before the draw, to show the draw on screen. */
export function beforeDraw(state) {
  return {
    ...state,
    fighters: state.fighters.map((fighter, who) => {
      const { energy: maxEnergy } = CHARACTERS[fighter.character];
      return {
        ...fighter,
        maxEnergy,
        energy: fighter.energy - (fighter.maxEnergy - maxEnergy),
        potion: state.kept[who],
        aura: null,
      };
    }),
  };
}

export function maxHp(fighter) {
  return CHARACTERS[fighter.character].hp;
}

/** HP both fighters lose at the end of the given round. */
export function suddenDeathDamage(round) {
  return Math.max(0, round - RULES.suddenDeathRound + 1);
}

/* ------------------------------------------------------------------ plans */

/** Commands a fighter can ever pick, including the potion while it is not used. */
export function availableCommands(fighter) {
  const { commands } = CHARACTERS[fighter.character];
  return fighter.potion ? [...commands, POTION_COMMAND] : commands;
}

/**
 * Walks through a (possibly unfinished) plan, which is a list of command ids.
 * Returns the slots used and energy left, or the reason why it is not allowed.
 */
export function inspectPlan(fighter, plan) {
  let { energy } = fighter;
  let slots = 0;
  let potion = Boolean(fighter.potion);
  for (const id of plan) {
    const command = getCommand(fighter.character, id);
    if (!command) return { ok: false, reason: 'unknown', slots, energy };
    if (command.kind === 'potion') {
      if (!potion) return { ok: false, reason: 'potion', slots, energy };
      potion = false;
    }
    if (command.cost > energy) return { ok: false, reason: 'energy', slots, energy };
    if (slots + command.slots > RULES.slots) return { ok: false, reason: 'slots', slots, energy };
    energy = Math.min(fighter.maxEnergy, energy - command.cost);
    slots += command.slots;
  }
  return { ok: true, reason: null, slots, energy };
}

export function isCompletePlan(fighter, plan) {
  if (!Array.isArray(plan)) return false;
  const result = inspectPlan(fighter, plan);
  return result.ok && result.slots === RULES.slots;
}

/** Keeps the longest valid beginning of a plan, e.g. after a command was taken out of the middle. */
export function trimPlan(fighter, plan) {
  const kept = [];
  for (const id of plan) {
    if (inspectPlan(fighter, [...kept, id]).ok) kept.push(id);
    else break;
  }
  return kept;
}

/** Turns a plan into one action per slot. Long commands wind up first and act in their last slot. */
function toActions(fighter, plan) {
  const actions = [];
  for (const id of plan) {
    const command = getCommand(fighter.character, id);
    for (let i = 1; i <= command.slots; i += 1) {
      actions.push({ command, first: i === 1, acts: i === command.slots });
    }
  }
  return actions;
}

/* ------------------------------------------------------------------ slots */

function drink(fighter, buff) {
  const potion = POTIONS[fighter.potion];
  fighter.potion = null;
  if (potion.heal) fighter.hp = Math.min(maxHp(fighter), fighter.hp + potion.heal);
  buff.damage += potion.damage || 0;
  buff.armor += potion.armor || 0;
  return potion.id;
}

/** Simultaneous movement, one tile at a time. Fighters never share a tile or swap sides. */
function moveFighters(fighters, steps) {
  const left = [steps[0], -steps[1]]; // now in arena direction: + is right
  let clash = false;
  while (left[0] !== 0 || left[1] !== 0) {
    const way = [Math.sign(left[0]), Math.sign(left[1])];
    const next = [clampTile(fighters[0].pos + way[0]), clampTile(fighters[1].pos + way[1])];
    if (next[0] >= next[1]) {
      if (way[0] > 0 && way[1] < 0) {
        // Both want the same tile (or each other's): they bounce off.
        next[0] = fighters[0].pos;
        next[1] = fighters[1].pos;
        clash = true;
      } else if (way[0] > 0) {
        next[0] = next[1] - 1;
      } else {
        next[1] = next[0] + 1;
      }
    }
    fighters[0].pos = next[0];
    fighters[1].pos = next[1];
    left[0] -= way[0];
    left[1] -= way[1];
  }
  return clash;
}

function strike(attack, defence, distanceBefore, distance, attackerBuff, defenderBuff) {
  const reaches = (tiles) => tiles <= attack.range && tiles >= (attack.minRange || 1);
  if (!reaches(distance) && !(attack.quick && reaches(distanceBefore))) return { result: 'miss', damage: 0 };
  if (defence && defence.kind === 'dodge') return { result: 'dodged', damage: 0 };
  let damage = attack.damage + attackerBuff.damage;
  const blocked = Boolean(defence && defence.kind === 'block' && !attack.pierce);
  if (blocked) damage = Math.floor(damage * (1 - defence.reduction));
  damage = Math.max(0, damage - defenderBuff.armor);
  return { result: blocked ? 'blocked' : 'hit', damage };
}

/**
 * Plays one slot and changes `fighters` and `buffs` in place.
 * `events` may be null when nobody needs to know what happened (balance runs).
 */
function playSlot(fighters, actions, buffs, events) {
  const acting = actions.map((action) => (action.acts ? action.command : null));

  for (let who = 0; who < 2; who += 1) {
    const { command, first } = actions[who];
    if (first) fighters[who].energy = Math.min(fighters[who].maxEnergy, fighters[who].energy - command.cost);
    if (command.kind === 'potion') {
      const potion = drink(fighters[who], buffs[who]);
      if (events) events.push({ type: 'potion', who, potion });
    }
  }

  const before = [fighters[0].pos, fighters[1].pos];
  const steps = [(acting[0] && acting[0].step) || 0, (acting[1] && acting[1].step) || 0];
  const clash = moveFighters(fighters, steps);
  if (events) {
    for (let who = 0; who < 2; who += 1) {
      if (steps[who]) events.push({ type: 'move', who, from: before[who], to: fighters[who].pos });
    }
    if (clash) events.push({ type: 'clash' });
  }

  for (let who = 0; who < 2; who += 1) {
    if (fighters[who].poison > 0) {
      fighters[who].poison -= 1;
      fighters[who].hp -= 1;
      if (events) events.push({ type: 'poison', who, damage: 1 });
    }
  }

  const distanceBefore = before[1] - before[0];
  const distance = fighters[1].pos - fighters[0].pos;
  const strikes = [null, null];
  for (let who = 0; who < 2; who += 1) {
    if (acting[who] && acting[who].kind === 'attack') {
      strikes[who] = strike(
        acting[who], acting[other(who)], distanceBefore, distance, buffs[who], buffs[other(who)],
      );
    }
  }
  for (let who = 0; who < 2; who += 1) {
    if (strikes[who]) {
      const { result, damage } = strikes[who];
      const target = fighters[other(who)];
      const attack = acting[who];
      target.hp -= damage;
      const poisoned = Boolean(attack.poison && result === 'hit' && damage > 0);
      if (poisoned) target.poison = Math.max(target.poison, attack.poison);
      if (events) events.push({ type: 'strike', who, command: attack.id, result, damage, poisoned });
    }
  }

  for (let who = 0; who < 2; who += 1) {
    if (strikes[who] && strikes[who].damage > 0 && acting[who].push) {
      const target = other(who);
      const from = fighters[target].pos;
      const away = target === 1 ? 1 : -1;
      let to = clampTile(from + away * acting[who].push);
      if (target === 1) to = Math.max(to, fighters[0].pos + 1);
      else to = Math.min(to, fighters[1].pos - 1);
      fighters[target].pos = to;
      if (events && to !== from) events.push({ type: 'push', who: target, from, to });
    }
  }
}

/* ------------------------------------------------------------------ round */

function findWinner(fighters) {
  const down = fighters.map((fighter) => fighter.hp <= 0);
  if (down[0] && down[1]) return DRAW;
  if (down[0]) return 1;
  if (down[1]) return 0;
  return null;
}

/** When sudden death takes both, the one who was healthier (in % of max HP) wins. */
function applySuddenDeath(fighters, damage) {
  const health = fighters.map((fighter) => fighter.hp / maxHp(fighter));
  fighters.forEach((fighter) => { fighter.hp -= damage; });
  const winner = findWinner(fighters);
  if (winner !== DRAW || health[0] === health[1]) return winner;
  return health[0] > health[1] ? 0 : 1;
}

/**
 * Plays a whole round.
 * @param state  result of createMatch() or of the previous resolveRound()
 * @param plans  two lists of command ids, one per player
 * @param quiet  skip collecting the slot by slot report
 * @returns {{state, slots, suddenDeath}} the next state and what to show on screen
 */
export function resolveRound(state, plans, quiet = false) {
  if (state.winner !== null) throw new Error('The match is already over');
  plans.forEach((plan, who) => {
    if (!isCompletePlan(state.fighters[who], plan)) throw new Error(`Player ${who + 1} has an invalid plan`);
  });

  const fighters = state.fighters.map((fighter) => ({ ...fighter }));
  const actions = plans.map((plan, who) => toActions(fighters[who], plan));
  // Auras work from the start of the round. Potions add to this once they are drunk.
  const buffs = fighters.map(({ aura }) => ({ damage: AURAS[aura]?.damage ?? 0, armor: AURAS[aura]?.armor ?? 0 }));
  const slots = [];
  let winner = null;

  for (let i = 0; i < RULES.slots && winner === null; i += 1) {
    const events = quiet ? null : [];
    playSlot(fighters, [actions[0][i], actions[1][i]], buffs, events);
    winner = findWinner(fighters);
    if (!quiet) {
      slots.push({
        actions: actions.map((list) => ({ command: list[i].command.id, windup: !list[i].acts })),
        events,
        fighters: fighters.map((fighter) => ({ ...fighter })),
      });
    }
  }

  let suddenDeath = 0;
  if (winner === null) {
    suddenDeath = suddenDeathDamage(state.round);
    if (suddenDeath) winner = applySuddenDeath(fighters, suddenDeath);
  }

  const next = { ...state, fighters, winner };
  if (winner === null) startNextRound(next);
  return { state: next, slots, suddenDeath };
}

function startNextRound(state) {
  state.round += 1;
  state.fighters.forEach((fighter) => {
    fighter.energy = Math.min(CHARACTERS[fighter.character].energy, fighter.energy + RULES.energyPerRound);
  });
  drawExtras(state);
}

/** Compact fingerprint of a state, exchanged to notice when two browsers disagree. */
export function checksum(state) {
  const text = JSON.stringify([
    state.round, state.rng, state.winner,
    state.fighters.map((f) => [f.character, f.hp, f.energy, f.pos, f.poison, f.potion, f.aura]),
  ]);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return hash >>> 0;
}
