import { describe, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, choosePlan, playAsComputer } from '../js/computer.js';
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

/** The simplest way to play: walk up and hit as hard as possible. */
function walkUpAndHit(state, who) {
  let distance = state.fighters[1].pos - state.fighters[0].pos;
  return buildPlan(state.fighters[who], (options) => {
    const hit = options.filter((c) => c.kind === 'attack' && distance <= c.range && distance >= (c.minRange || 1))
      .sort((a, b) => b.damage - a.damage)[0];
    if (!hit) distance = Math.max(1, distance - 1);
    return hit || options[0];
  });
}

/** Share of matches that the computer wins against another way of playing. */
function winRate(matches, opponent, think = (state, seat, random) => planRound(state, random)[seat]) {
  const random = randomFrom(3);
  const pick = (list) => list[Math.floor(random() * list.length)];
  let wins = 0;
  for (let n = 0; n < matches; n += 1) {
    const seat = n % 2;
    let state = createMatch({ characters: [pick(CHARACTER_IDS), pick(CHARACTER_IDS)], seed: n });
    while (state.winner === null) {
      const plans = [];
      plans[seat] = think(state, seat, random);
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

  test('does not know what will be drawn next', () => {
    for (let seed = 0; seed < 20; seed += 1) {
      const state = createMatch({ characters: ['mage', 'orc'], seed });
      const plansWith = (rng) => planRound({ ...state, rng }, randomFrom(seed));
      for (const rng of [2, 3, 4]) assert.deepEqual(plansWith(rng), plansWith(1));
    }
  });

  test('takes a sure win', () => {
    // The orc cannot block or dodge, and the daggers hit even if he steps back.
    const state = createMatch({ characters: ['thief', 'orc'], seed: 2 });
    state.fighters.forEach((fighter) => { fighter.aura = null; });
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
    const rate = winRate(300, walkUpAndHit);
    assert.ok(rate > 0.55, `won ${rate}`);
  });
});

describe('difficulty', () => {
  const level = (id) => (state, seat, random) => choosePlan(state, seat, id, random);

  test('easy often loses to somebody who only walks up and hits', () => {
    const rate = winRate(200, walkUpAndHit, level('easy'));
    assert.ok(rate > 0.2 && rate < 0.45, `won ${rate}`);
  });

  test('normal always thinks', () => {
    const state = createMatch({ characters: ['mage', 'orc'], seed: 4 });
    let calls = 0;
    const random = randomFrom(6);
    // Planning needs far more random numbers than a careless plan.
    for (let n = 0; n < 20; n += 1) {
      calls = 0;
      choosePlan(state, 1, 'normal', () => { calls += 1; return random(); });
      assert.ok(calls > 50);
    }
  });

  test('every level gives legal plans for every fighter', () => {
    const random = randomFrom(7);
    for (const id of Object.keys(LEVELS)) {
      for (const character of CHARACTER_IDS) {
        const state = createMatch({ characters: ['knight', character], seed: 1 });
        for (let n = 0; n < 10; n += 1) assert.ok(isCompletePlan(state.fighters[1], choosePlan(state, 1, id, random)));
      }
    }
  });
});

describe('computer opponent', () => {
  function start(level = 'normal') {
    const [here, there] = linkTransports();
    const player = new Session(here, 0);
    const computer = new Session(there, 1);
    const stopped = playAsComputer(computer, 1, { level }, randomFrom(5));
    stopped.catch(() => {});
    return { player, computer, stopped };
  }

  test('plays complete matches by the rules, one after the other', async () => {
    const { player, computer, stopped } = start();
    const random = randomFrom(8);
    for (let match = 1; match <= 3; match += 1) {
      // The player can switch potions and auras off between matches, and the computer has to go along.
      const extras = match !== 2;
      const { values: choices, seed } = await player.exchange(decisionKey.fighter(match), { fighter: 'knight', name: 'Anna', extras });
      const characters = choices.map(({ fighter }) => fighter);
      assert.equal(choices[1].name, '', 'the computer goes by its fighter');
      assert.ok(CHARACTER_IDS.includes(characters[1]));
      let state = createMatch({ characters, seed, extras });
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
    await player.exchange(decisionKey.fighter(1), { fighter: 'thief', name: '' });
    const key = decisionKey.round(1, 1);
    while (!player.peerIsReady(key)) await new Promise((resolve) => { setTimeout(resolve, 5); });
    // Its choice is fixed and hidden, although the player has not sent anything yet.
    assert.equal(computer.peerIsReady(key), false);
    computer.end(new Error('enough'));
  });

  test('its plan never depends on the plan of the player', async () => {
    // Without random secrets, the same match can be played again with another plan.
    const secrets = mock.method(crypto, 'getRandomValues', (bytes) => bytes.fill(1));
    /** Plays some rounds, the last one with a plan of its own, and returns both plans of that round. */
    const replay = async (level, rounds, lastPlan) => {
      const { player, computer } = start(level);
      const { values: choices, seed } = await player.exchange(decisionKey.fighter(1), { fighter: 'knight', name: '' });
      const characters = choices.map(({ fighter }) => fighter);
      let state = createMatch({ characters, seed });
      let plans;
      for (let round = 1; round <= rounds; round += 1) {
        const random = randomFrom(round === rounds ? lastPlan : round);
        const plan = buildPlan(state.fighters[0], (options) => options[Math.floor(random() * options.length)]);
        const { values } = await player.exchange(decisionKey.round(1, round), { plan, check: checksum(state) });
        plans = values.map((value) => value.plan);
        state = resolveRound(state, plans).state;
      }
      computer.end(new Error('enough'));
      return plans;
    };
    try {
      for (const [level, rounds] of [['normal', 1], ['normal', 2], ['easy', 1], ['easy', 2]]) {
        const [mine, answer] = await replay(level, rounds, 100);
        for (let lastPlan = 101; lastPlan < 110; lastPlan += 1) {
          const [other, otherAnswer] = await replay(level, rounds, lastPlan);
          assert.notDeepEqual(other, mine);
          assert.deepEqual(otherAnswer, answer);
        }
      }
    } finally {
      secrets.mock.restore();
    }
  });
});
