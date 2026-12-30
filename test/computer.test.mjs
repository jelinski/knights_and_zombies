import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { playAsComputer } from '../js/computer.js';
import { CHARACTER_IDS } from '../js/engine/characters.js';
import {
  DRAW, RULES, availableCommands, checksum, createMatch, inspectPlan, isCompletePlan, resolveRound,
} from '../js/engine/engine.js';
import { nextRandom } from '../js/engine/rng.js';
import { planRound } from '../js/engine/strategy.js';
import { linkTransports } from '../js/net/linked-transport.js';
import { Session, decisionKey } from '../js/net/session.js';

/** Repeatable random numbers, so these tests cannot fail by bad luck. */
function randomFrom(seed) {
  let state = seed;
  return () => {
    const result = nextRandom(state);
    state = result.state;
    return result.value;
  };
}

/** Fills a plan by asking for one legal command after the other. */
function buildPlan(fighter, choose) {
  const plan = [];
  while (inspectPlan(fighter, plan).slots < RULES.slots) {
    plan.push(choose(availableCommands(fighter).filter((c) => inspectPlan(fighter, [...plan, c.id]).ok)).id);
  }
  return plan;
}

/** Share of matches that planRound() wins against another way of playing. */
function winRate(matches, opponent) {
  const random = randomFrom(3);
  const pick = (list) => list[Math.floor(random() * list.length)];
  let wins = 0;
  for (let n = 0; n < matches; n += 1) {
    const seat = n % 2;
    let state = createMatch({ characters: [pick(CHARACTER_IDS), pick(CHARACTER_IDS)], seed: n });
    while (state.winner === null) {
      const plans = planRound(state, random);
      plans[1 - seat] = opponent(state, 1 - seat, pick);
      state = resolveRound(state, plans, true).state;
    }
    wins += state.winner === DRAW ? 0.5 : Number(state.winner === seat);
  }
  return wins / matches;
}

describe('strategy', () => {
  test('always finds legal plans, for every pairing and situation', () => {
    const random = randomFrom(1);
    for (const first of CHARACTER_IDS) {
      for (const second of CHARACTER_IDS) {
        let state = createMatch({ characters: [first, second], seed: 9 });
        while (state.winner === null) {
          const plans = planRound(state, random);
          plans.forEach((plan, who) => assert.ok(isCompletePlan(state.fighters[who], plan), `${first} ${second} ${plan}`));
          state = resolveRound(state, plans, true).state;
        }
      }
    }
  });

  test('does not change the match while thinking', () => {
    const state = createMatch({ characters: ['mage', 'orc'], seed: 2 });
    const copy = structuredClone(state);
    planRound(state, randomFrom(1));
    assert.deepEqual(state, copy);
  });

  test('takes a sure win', () => {
    // The orc cannot block or dodge, and the daggers hit even if he steps back.
    const state = createMatch({ characters: ['thief', 'orc'], seed: 2 });
    state.fighters[0].pos = 4;
    state.fighters[1].pos = 5;
    state.fighters[1].hp = 2;
    state.fighters[1].potion = null;
    for (let seed = 0; seed < 20; seed += 1) {
      const random = randomFrom(seed);
      const [plan] = planRound(state, random);
      for (let n = 0; n < 50; n += 1) {
        const answer = buildPlan(state.fighters[1], (options) => options[Math.floor(random() * options.length)]);
        assert.equal(resolveRound(state, [plan, answer], true).state.winner, 0, `${plan} against ${answer}`);
      }
    }
  });

  test('beats somebody who plays at random', () => {
    const rate = winRate(100, (state, who, pick) => buildPlan(state.fighters[who], pick));
    assert.ok(rate > 0.8, `won ${rate}`);
  });

  test('beats somebody who only walks up and hits', () => {
    const rate = winRate(300, (state, who) => {
      let distance = state.fighters[1].pos - state.fighters[0].pos;
      return buildPlan(state.fighters[who], (options) => {
        const hit = options.filter((c) => c.kind === 'attack' && distance <= c.range && distance >= (c.minRange || 1))
          .sort((a, b) => b.damage - a.damage)[0];
        if (!hit) distance = Math.max(1, distance - 1);
        return hit || options[0];
      });
    });
    assert.ok(rate > 0.55, `won ${rate}`);
  });
});

describe('computer opponent', () => {
  function start() {
    const [here, there] = linkTransports();
    const player = new Session(here, 0);
    const computer = new Session(there, 1);
    const stopped = playAsComputer(computer, 1, randomFrom(5));
    stopped.catch(() => {});
    return { player, computer, stopped };
  }

  test('plays complete matches by the rules, one after the other', async () => {
    const { player, computer, stopped } = start();
    const random = randomFrom(8);
    for (let match = 1; match <= 3; match += 1) {
      const { values: characters, seed } = await player.exchange(decisionKey.fighter(match), 'knight');
      assert.ok(CHARACTER_IDS.includes(characters[1]));
      let state = createMatch({ characters, seed });
      while (state.winner === null) {
        const [plan] = planRound(state, random);
        const { values } = await player.exchange(decisionKey.round(match, state.round), { plan, check: checksum(state) });
        assert.equal(values[1].check, checksum(state));
        assert.ok(isCompletePlan(state.fighters[1], values[1].plan));
        state = resolveRound(state, values.map((value) => value.plan)).state;
      }
    }
    computer.end(new Error('enough'));
    await assert.rejects(stopped, /enough/);
  });

  test('locks in its plan before the player has decided', async () => {
    const { player, computer } = start();
    await player.exchange(decisionKey.fighter(1), 'thief');
    const key = decisionKey.round(1, 1);
    while (!player.peerIsReady(key)) await new Promise((resolve) => { setTimeout(resolve, 5); });
    // Its choice is fixed and hidden, although the player has not sent anything yet.
    assert.equal(computer.peerIsReady(key), false);
    computer.end(new Error('enough'));
  });
});
