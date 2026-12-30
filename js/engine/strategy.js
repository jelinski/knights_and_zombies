/**
 * Finds good plans for a round. Used by the computer opponent and by the
 * balance script.
 *
 * Both players plan in secret, so there is no single best plan: whatever is
 * predictable can be countered. Instead, a handful of plans for each side play
 * against each other in the real engine. That gives the odds with which a
 * careful player would pick each of them. Weak plans are then replaced with
 * variations of good ones, a few times over, and finally the odds decide.
 *
 * It looks one round ahead and only at what both players can see. It never gets
 * to know the plan of the opponent.
 */
import { CHARACTERS, EXTRAS_DRAW, getCommand } from './characters.js';
import {
  DRAW, RULES, availableCommands, inspectPlan, maxHp, resolveRound, suddenDeathDamage,
} from './engine.js';

const SOLVER_STEPS = 60;
const POTION_WORTH = 0.08;
const POTION_CHANCE = EXTRAS_DRAW.filter((entry) => entry?.kind === 'potion').length / EXTRAS_DRAW.length;

/** How good a state is for the first player. The second one wants the opposite. */
function score(state) {
  if (state.winner === DRAW) return 0;
  if (state.winner !== null) return state.winner === 0 ? 1.5 : -1.5;
  const soon = suddenDeathDamage(state.round);
  const worth = state.fighters.map((f, who) => {
    // What comes out of the next draw is only luck, so a potion counts with its odds and an aura not at all.
    const potion = state.kept[who] ? 1 : POTION_CHANCE;
    const energy = f.energy - (f.maxEnergy - CHARACTERS[f.character].energy);
    return (f.hp - f.poison * 0.8 - soon) / maxHp(f) + energy * 0.015 + potion * POTION_WORTH;
  });
  return worth[0] - worth[1];
}

/**
 * Regret matching: both sides repeatedly shift towards the plans they wish they
 * had played. Returns how often each side played each of its plans.
 */
function solve(matrix) {
  const size = matrix.length;
  const list = () => [new Float64Array(size), new Float64Array(size)];
  const regret = list();
  const total = list();
  const odds = list();
  for (let step = 0; step < SOLVER_STEPS; step += 1) {
    for (let who = 0; who < 2; who += 1) {
      let sum = 0;
      for (let i = 0; i < size; i += 1) sum += Math.max(0, regret[who][i]);
      for (let i = 0; i < size; i += 1) {
        odds[who][i] = sum > 0 ? Math.max(0, regret[who][i]) / sum : 1 / size;
        total[who][i] += odds[who][i];
      }
    }
    const gain = list();
    let value = 0;
    for (let i = 0; i < size; i += 1) {
      for (let j = 0; j < size; j += 1) {
        gain[0][i] += matrix[i][j] * odds[1][j];
        gain[1][j] -= matrix[i][j] * odds[0][i];
      }
      value += odds[0][i] * gain[0][i];
    }
    for (let i = 0; i < size; i += 1) {
      regret[0][i] += gain[0][i] - value;
      regret[1][i] += gain[1][i] + value;
    }
  }
  return total;
}

/**
 * Chooses a plan for each side.
 * @param state   the match at the start of a round
 * @param random  returns numbers from 0 to 1, like Math.random
 * @param plans        how many plans per side are compared
 * @param generations  how many times they are improved
 * @returns two plans in seat order, each chosen without knowing the other
 */
export function planRound(state, random, { plans: size = 14, generations = 3 } = {}) {
  // The random numbers of the match would give away the next draw, so it has to imagine its own.
  const imagined = { ...state, rng: Math.floor(random() * 2 ** 32) };
  const ids = state.fighters.map((fighter) => availableCommands(fighter).map((command) => command.id));
  const pickFrom = (list) => list[Math.floor(random() * list.length)];

  /** Completes a list of wishes into a legal plan. */
  const makePlan = (who, wishes) => {
    const fighter = state.fighters[who];
    const plan = [];
    let used = 0;
    let wish = 0;
    while (used < RULES.slots) {
      let id = wish < wishes.length ? wishes[wish] : pickFrom(ids[who]);
      wish += 1;
      let result = inspectPlan(fighter, [...plan, id]);
      for (let i = 0; !result.ok; i += 1) {
        // Stepping forward is always possible.
        id = i < 20 ? pickFrom(ids[who]) : 'forward';
        result = inspectPlan(fighter, [...plan, id]);
      }
      plan.push(id);
      used = result.slots;
    }
    return plan;
  };

  const vary = (who, plan) => {
    const copy = [...plan];
    for (let i = random() < 0.5 ? 1 : 2; i > 0; i -= 1) copy[Math.floor(random() * copy.length)] = pickFrom(ids[who]);
    if (random() < 0.3) {
      const [moved] = copy.splice(Math.floor(random() * copy.length), 1);
      copy.splice(Math.floor(random() * (copy.length + 1)), 0, moved);
    }
    return makePlan(who, copy);
  };

  /**
   * The obvious plan: walk up and hit as hard as possible.
   * @param drift  how many tiles per slot the opponent is expected to come closer
   */
  const makeRush = (who, drift) => {
    const fighter = state.fighters[who];
    const plan = [];
    let distance = state.fighters[1].pos - state.fighters[0].pos;
    let slots = 0;
    while (slots < RULES.slots) {
      const [hit] = availableCommands(fighter)
        .filter((c) => c.kind === 'attack' && inspectPlan(fighter, [...plan, c.id]).ok)
        .filter((c) => {
          const there = Math.max(1, distance - drift * c.slots - (c.step || 0));
          return there <= c.range && there >= (c.minRange || 1);
        })
        .sort((a, b) => b.damage + (b.poison || 0) - a.damage - (a.poison || 0));
      const command = hit || getCommand(fighter.character, 'forward');
      plan.push(command.id);
      slots += command.slots;
      distance = Math.max(1, Math.min(RULES.tiles - 1, distance - drift * command.slots - Math.max(0, command.step || 0)));
    }
    return plan;
  };

  // The obvious plans always stay in the race, so that they never come as a surprise.
  const obvious = [0, 1].map((who) => [0, 1, -1].map((drift) => makeRush(who, drift)));
  const plans = obvious.map((list, who) => [
    ...list, ...Array.from({ length: size - list.length }, () => makePlan(who, [])),
  ]);
  let odds;
  for (let generation = 0; generation < generations; generation += 1) {
    if (generation) {
      for (let who = 0; who < 2; who += 1) {
        const order = [...odds[who].keys()].sort((a, b) => odds[who][b] - odds[who][a]);
        const best = order.slice(0, 5);
        order.slice(size >> 1).filter((i) => i >= obvious[who].length)
          .forEach((i) => { plans[who][i] = vary(who, plans[who][pickFrom(best)]); });
      }
    }
    odds = solve(plans[0].map((a) => plans[1].map((b) => score(resolveRound(imagined, [a, b], true).state))));
  }

  return plans.map((list, who) => {
    let left = random() * SOLVER_STEPS;
    return list.find((_, i) => {
      left -= odds[who][i];
      return left <= 0;
    }) || list[size - 1];
  });
}
