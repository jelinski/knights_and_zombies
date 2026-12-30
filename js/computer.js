/**
 * The computer opponent. It is a complete second player: it follows the match
 * with its own copy of the engine and talks to the game only through a session,
 * exactly like a friend on another device. It has to lock in its plan before it
 * gets to see yours, so it cannot cheat.
 */
import { CHARACTER_IDS } from './engine/characters.js';
import { checksum, createMatch, resolveRound } from './engine/engine.js';
import { planRound } from './engine/strategy.js';
import { decisionKey } from './net/session.js';

/** How hard it thinks. More makes it only slightly stronger, but slower on phones. */
const EFFORT = { plans: 24, generations: 5 };

/** Plays match after match with random fighters. Only ends by throwing when the session does. */
export async function playAsComputer(session, seat, random = Math.random) {
  for (let number = 1; ; number += 1) {
    const choice = CHARACTER_IDS[Math.floor(random() * CHARACTER_IDS.length)];
    const { values: characters, seed } = await session.exchange(decisionKey.fighter(number), choice);
    let state = createMatch({ characters, seed });
    while (state.winner === null) {
      const plan = planRound(state, random, EFFORT)[seat];
      const { values } = await session.exchange(
        decisionKey.round(number, state.round),
        { plan, check: checksum(state) },
      );
      state = resolveRound(state, values.map((value) => value.plan), true).state;
    }
  }
}
