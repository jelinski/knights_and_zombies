/**
 * The computer opponent. It is a complete second player: it follows the match
 * with its own copy of the engine and talks to the game only through a session,
 * exactly like a friend on another device. It has to lock in its plan before it
 * gets to see yours, so it cannot cheat.
 */
import { CHARACTER_IDS } from './engine/characters.js';
import {
  RULES, availableCommands, checksum, createMatch, inspectPlan, resolveRound,
} from './engine/engine.js';
import { planRound } from './engine/strategy.js';
import { decisionKey } from './net/session.js';

/** How hard it thinks. More makes it only slightly stronger, but slower on phones. */
const EFFORT = { plans: 24, generations: 5 };

/** The difficulty levels. `careless` is the share of rounds it plays without thinking. */
export const LEVELS = {
  easy: { careless: 0.5 },
  normal: { careless: 0 },
};

/** Any legal plan, good or bad. */
function carelessPlan(fighter, random) {
  const plan = [];
  while (inspectPlan(fighter, plan).slots < RULES.slots) {
    const options = availableCommands(fighter).filter((command) => inspectPlan(fighter, [...plan, command.id]).ok);
    plan.push(options[Math.floor(random() * options.length)].id);
  }
  return plan;
}

export function choosePlan(state, seat, level, random) {
  if (random() < LEVELS[level].careless) return carelessPlan(state.fighters[seat], random);
  return planRound(state, random, EFFORT)[seat];
}

/**
 * Plays match after match with random fighters. Only ends by throwing when the session does.
 * @param opponent  its `level` may change between matches
 */
export async function playAsComputer(session, seat, opponent, random = Math.random) {
  for (let number = 1; ; number += 1) {
    const fighter = CHARACTER_IDS[Math.floor(random() * CHARACTER_IDS.length)];
    const { values: choices, seed } = await session.exchange(decisionKey.fighter(number), { fighter, name: '' });
    let state = createMatch({ characters: choices.map((choice) => choice.fighter), seed, extras: choices[0].extras });
    while (state.winner === null) {
      const plan = choosePlan(state, seat, opponent.level, random);
      const { values } = await session.exchange(
        decisionKey.round(number, state.round),
        { plan, check: checksum(state) },
      );
      state = resolveRound(state, values.map((value) => value.plan), true).state;
    }
  }
}
