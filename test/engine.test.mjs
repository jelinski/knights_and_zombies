import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { AURAS, CHARACTERS, CHARACTER_IDS, EXTRAS_DRAW } from '../js/engine/characters.js';
import {
  DRAW, RULES, availableCommands, beforeDraw, checksum, createMatch, inspectPlan, isCompletePlan, resolveRound,
  suddenDeathDamage, trimPlan,
} from '../js/engine/engine.js';

const WAIT = ['back', 'back', 'back', 'back', 'back'];

/** A match with hand-picked positions and values, so every test controls its own situation. */
function setup(first, second, { pos = [2, 3], fighters = [{}, {}], ...rest } = {}) {
  const state = createMatch({ characters: [first, second], seed: 1 });
  // What was drawn is up to the test as well.
  state.fighters.forEach((fighter) => {
    const { energy } = CHARACTERS[fighter.character];
    Object.assign(fighter, { potion: 'healing', aura: null, energy, maxEnergy: energy });
  });
  return {
    ...state,
    ...rest,
    fighters: state.fighters.map((fighter, who) => ({ ...fighter, pos: pos[who], ...fighters[who] })),
  };
}

const hp = (id) => CHARACTERS[id].hp;
const strikes = (slot) => slot.events.filter((event) => event.type === 'strike');

/** Pads a plan with a harmless command so tests only spell out what matters. */
const plan = (...ids) => [...ids, ...WAIT].slice(0, 5);

describe('match setup', () => {
  test('fighters start at full strength on their own side', () => {
    const state = createMatch({ characters: ['knight', 'orc'], seed: 7 });
    assert.deepEqual(state.fighters.map((f) => f.pos), RULES.start);
    assert.deepEqual(state.fighters.map((f) => f.hp), [hp('knight'), hp('orc')]);
    assert.ok(state.fighters.every((f) => f.energy === f.maxEnergy));
  });

  test('the same seed always gives the same match', () => {
    const options = { characters: ['mage', 'thief'], seed: 123 };
    assert.deepEqual(createMatch(options), createMatch(options));
  });

  test('each player gets the home arena about half of the time', () => {
    let first = 0;
    for (let seed = 0; seed < 4000; seed += 1) {
      const { background } = createMatch({ characters: ['knight', 'zombie'], seed });
      assert.ok(background === 'knight' || background === 'zombie');
      if (background === 'knight') first += 1;
    }
    assert.ok(first > 1850 && first < 2150, `player 1 got ${first} of 4000`);
  });
});

describe('plans', () => {
  const { fighters: [knight, orc] } = setup('knight', 'orc');

  test('must fill exactly five slots', () => {
    assert.equal(isCompletePlan(knight, WAIT), true);
    assert.equal(isCompletePlan(knight, WAIT.slice(1)), false);
    assert.equal(isCompletePlan(knight, [...WAIT, 'back']), false);
  });

  test('the orc smash counts as two slots and cannot start in the last one', () => {
    assert.equal(isCompletePlan(orc, ['attack', 'back', 'back', 'back']), true);
    assert.equal(inspectPlan(orc, ['back', 'back', 'back', 'back', 'attack']).reason, 'slots');
  });

  test('cannot spend energy the fighter does not have', () => {
    assert.equal(inspectPlan(knight, ['attack', 'attack']).energy, 1);
    assert.equal(inspectPlan(knight, ['attack', 'attack', 'attack']).reason, 'energy');
    assert.equal(inspectPlan(knight, ['attack', 'attack', 'forward', 'attack']).ok, true);
  });

  test('energy never exceeds the maximum', () => {
    assert.equal(inspectPlan(knight, ['forward', 'forward']).energy, CHARACTERS.knight.energy);
  });

  test('only one potion, and only while there is one', () => {
    assert.equal(inspectPlan(knight, ['potion']).ok, true);
    assert.equal(inspectPlan(knight, ['potion', 'potion']).reason, 'potion');
    assert.equal(inspectPlan({ ...knight, potion: null }, ['potion']).reason, 'potion');
    assert.ok(!availableCommands({ ...knight, potion: null }).some((c) => c.id === 'potion'));
  });

  test('commands of other characters and garbage are refused', () => {
    assert.equal(isCompletePlan(orc, plan('block')), false);
    assert.equal(isCompletePlan(knight, plan('constructor')), false);
    assert.equal(isCompletePlan(knight, 'back'), false);
    assert.equal(isCompletePlan(knight, undefined), false);
    assert.throws(() => resolveRound(setup('knight', 'orc'), [WAIT, plan('block')]), /Player 2/);
  });

  test('trimming drops everything from the first command that no longer fits', () => {
    assert.deepEqual(trimPlan(knight, ['attack', 'attack', 'attack', 'back']), ['attack', 'attack']);
  });
});

describe('movement', () => {
  const positions = (state, plans, slot = 0) => resolveRound(state, plans).slots[slot].fighters.map((f) => f.pos);

  test('forward and back are relative to the side of the fighter', () => {
    const state = setup('knight', 'knight', { pos: [1, 4] });
    assert.deepEqual(positions(state, [plan('forward'), plan('forward')]), [2, 3]);
    assert.deepEqual(positions(state, [plan('back'), plan('back')]), [0, 5]);
  });

  test('the edges of the arena stop fighters', () => {
    const state = setup('knight', 'knight', { pos: [0, 5] });
    assert.deepEqual(positions(state, [WAIT, WAIT], 4), [0, 5]);
  });

  test('fighters never pass through each other', () => {
    const state = setup('knight', 'knight', { pos: [2, 3] });
    assert.deepEqual(positions(state, [plan('forward'), plan('forward')]), [2, 3]);
    assert.deepEqual(positions(state, [plan('forward'), plan('block')]), [2, 3]);
  });

  test('two fighters stepping on the same tile bounce off', () => {
    const { slots } = resolveRound(setup('knight', 'knight', { pos: [1, 3] }), [plan('forward'), plan('forward')]);
    assert.deepEqual(slots[0].fighters.map((f) => f.pos), [1, 3]);
    assert.ok(slots[0].events.some((event) => event.type === 'clash'));
  });

  test('chasing a retreating fighter keeps the distance', () => {
    const state = setup('knight', 'knight', { pos: [2, 3] });
    assert.deepEqual(positions(state, [plan('forward'), plan('back')]), [3, 4]);
  });

  test('forward restores energy even when the way is blocked', () => {
    const state = setup('knight', 'knight', { fighters: [{ energy: 1 }, {}] });
    assert.equal(resolveRound(state, [plan('forward'), plan('block')]).slots[0].fighters[0].energy, 2);
  });
});

describe('fighting', () => {
  test('a hit in range hurts, out of range it misses', () => {
    const near = resolveRound(setup('knight', 'zombie'), [plan('attack'), plan('forward')]);
    assert.equal(near.slots[0].fighters[1].hp, hp('zombie') - 3);
    const far = resolveRound(setup('knight', 'zombie', { pos: [1, 4] }), [plan('attack'), plan('forward')]);
    assert.equal(strikes(far.slots[0])[0].result, 'miss');
  });

  test('stepping back in the same slot avoids a normal hit', () => {
    const { slots } = resolveRound(setup('knight', 'zombie'), [plan('attack'), plan('back')]);
    assert.equal(strikes(slots[0])[0].result, 'miss');
    assert.equal(slots[0].fighters[1].hp, hp('zombie'));
  });

  test('stepping into an attack gets you hit', () => {
    const { slots } = resolveRound(setup('knight', 'zombie', { pos: [1, 3] }), [plan('attack'), plan('forward')]);
    assert.equal(slots[0].fighters[1].hp, hp('zombie') - 3);
  });

  test('both fighters can hit each other in the same slot', () => {
    const { slots } = resolveRound(setup('knight', 'knight'), [plan('attack'), plan('attack')]);
    assert.deepEqual(slots[0].fighters.map((f) => f.hp), [hp('knight') - 3, hp('knight') - 3]);
  });

  test('the knight shield stops everything, other blocks stop half', () => {
    const shield = resolveRound(setup('knight', 'knight'), [plan('attack'), plan('block')]);
    assert.deepEqual(strikes(shield.slots[0])[0], {
      type: 'strike', who: 0, command: 'attack', result: 'blocked', damage: 0, poisoned: false,
    });
    const arms = resolveRound(setup('knight', 'zombie'), [plan('attack'), plan('block')]);
    assert.equal(arms.slots[0].fighters[1].hp, hp('zombie') - 1);
  });

  test('blocking lasts for one slot only', () => {
    const { slots } = resolveRound(setup('knight', 'knight'), [plan('forward', 'attack'), plan('block', 'forward')]);
    assert.equal(slots[1].fighters[1].hp, hp('knight') - 3);
  });
});

describe('signature moves', () => {
  test('knight: shield bash ignores block and pushes', () => {
    const { slots } = resolveRound(setup('knight', 'knight'), [plan('special'), plan('block')]);
    assert.equal(slots[0].fighters[1].hp, hp('knight') - 3);
    assert.equal(slots[0].fighters[1].pos, 4);
  });

  test('a push cannot move anybody out of the arena', () => {
    const { slots } = resolveRound(setup('knight', 'knight', { pos: [4, 5] }), [plan('special'), plan('block')]);
    assert.equal(slots[0].fighters[1].pos, 5);
  });

  test('zombie: claws poison for three slots, also into the next round', () => {
    const early = resolveRound(setup('zombie', 'orc'), [plan('attack'), plan('forward')]);
    assert.deepEqual(early.slots.map((s) => s.fighters[1].hp), [2, 3, 4, 5, 5].map((lost) => hp('orc') - lost));
    const late = resolveRound(
      setup('zombie', 'orc', { pos: [4, 5] }),
      [['forward', 'forward', 'forward', 'forward', 'attack'], WAIT],
    );
    assert.equal(late.state.fighters[1].poison, 3);
  });

  test('zombie: a second hit renews the poison instead of adding to it', () => {
    const { slots } = resolveRound(
      setup('zombie', 'orc', { pos: [4, 5] }),
      [plan('attack', 'attack'), WAIT],
    );
    assert.equal(slots[1].fighters[1].poison, 3);
  });

  test('zombie: a blocked claw does not poison', () => {
    const { slots } = resolveRound(setup('zombie', 'mage'), [plan('attack'), plan('block')]);
    assert.equal(slots[0].fighters[1].poison, 0);
  });

  test('zombie: grab reaches two tiles and pulls the target next to him', () => {
    const { slots } = resolveRound(setup('zombie', 'knight', { pos: [1, 3] }), [plan('special'), plan('block')]);
    assert.deepEqual(slots[0].fighters.map((f) => f.pos), [1, 2]);
    assert.equal(slots[0].fighters[1].hp, hp('knight') - 2);
  });

  test('mage: fireball flies far but not at point-blank', () => {
    const far = resolveRound(setup('mage', 'orc', { pos: [0, 4] }), [plan('special'), plan('special')]);
    assert.equal(far.slots[0].fighters[1].hp, hp('orc') - 4);
    const near = resolveRound(setup('mage', 'orc'), [plan('special'), plan('forward')]);
    assert.equal(strikes(near.slots[0])[0].result, 'miss');
  });

  test('mage: a second fireball has to wait until some mana is back', () => {
    const { fighters: [mage] } = setup('mage', 'orc');
    assert.equal(inspectPlan(mage, ['special', 'special']).reason, 'energy');
    assert.equal(inspectPlan(mage, ['special', 'forward', 'special']).ok, true);
  });

  test('thief: daggers hit a target that steps away', () => {
    const { slots } = resolveRound(setup('thief', 'knight'), [plan('attack'), plan('back')]);
    assert.equal(slots[0].fighters[1].hp, hp('knight') - 2);
  });

  test('thief: leaping back avoids even a fireball', () => {
    const { slots } = resolveRound(setup('mage', 'thief', { pos: [1, 3] }), [plan('special'), plan('dodge')]);
    assert.equal(strikes(slots[0])[0].result, 'dodged');
    assert.equal(slots[0].fighters[1].pos, 5);
  });

  test('thief: dash closes the gap and ignores block', () => {
    const { slots } = resolveRound(setup('thief', 'knight', { pos: [1, 4] }), [plan('special'), plan('block')]);
    assert.equal(slots[0].fighters[0].pos, 3);
    assert.equal(slots[0].fighters[1].hp, hp('knight') - 2);
  });

  test('orc: the smash winds up first and lands one slot later', () => {
    const { slots } = resolveRound(
      setup('orc', 'zombie', { pos: [1, 3] }),
      [['attack', 'back', 'back', 'back'], plan('block', 'special')],
    );
    assert.equal(slots[0].actions[0].windup, true);
    assert.deepEqual(strikes(slots[0]), []);
    assert.equal(slots[1].actions[0].windup, false);
    assert.equal(slots[1].fighters[1].hp, hp('zombie') - 5);
  });

  test('orc: a shield stops the smash, but only if it is up when the axe lands', () => {
    const smash = ['attack', 'back', 'back', 'back'];
    const inTime = resolveRound(setup('orc', 'knight'), [smash, plan('forward', 'block')]);
    assert.equal(inTime.slots[1].fighters[1].hp, hp('knight'));
    const tooEarly = resolveRound(setup('orc', 'knight'), [smash, plan('block', 'forward')]);
    assert.equal(tooEarly.slots[1].fighters[1].hp, hp('knight') - 5);
  });
});

describe('potions and auras', () => {
  const withPotion = (potion, extra = {}) => ({ fighters: [{ potion, ...extra }, {}] });

  test('healing restores HP but never above the maximum', () => {
    const hurt = resolveRound(setup('knight', 'orc', { pos: [0, 5], ...withPotion('healing', { hp: 10 }) }), [plan('potion'), WAIT]);
    assert.equal(hurt.state.fighters[0].hp, 13);
    assert.equal(hurt.slots[0].fighters[0].potion, null, 'the bottle is empty');
    const full = resolveRound(setup('knight', 'orc', { pos: [0, 5], ...withPotion('healing') }), [plan('potion'), WAIT]);
    assert.equal(full.state.fighters[0].hp, hp('knight'));
  });

  test('rage makes later hits stronger, but only in this round', () => {
    const state = setup('thief', 'orc', { pos: [4, 5], ...withPotion('rage') });
    const first = resolveRound(state, [['attack', 'potion', 'attack', 'back', 'back'], WAIT]);
    assert.deepEqual(first.slots.map((s) => s.fighters[1].hp).slice(0, 3), [18, 18, 14]);
    first.state.fighters[0].aura = null;
    first.state.fighters[1].aura = null;
    const second = resolveRound(first.state, [plan('forward', 'forward', 'attack'), WAIT]);
    assert.equal(second.slots[2].fighters[1].hp, 12);
  });

  test('stone softens hits against the drinker', () => {
    const state = setup('knight', 'orc', withPotion('stone'));
    const { slots } = resolveRound(state, [plan('potion', 'forward'), ['attack', 'forward', 'forward', 'forward']]);
    assert.equal(slots[1].fighters[0].hp, hp('knight') - 3);
  });

  test('an aura helps only the fighter who has it', () => {
    /** HP both lose when they hit each other. */
    const lost = (...auras) => resolveRound(setup('knight', 'knight', { fighters: auras.map((aura) => ({ aura })) }), [plan('attack'), plan('attack')])
      .slots[0].fighters.map((f) => hp('knight') - f.hp);
    assert.deepEqual(lost(null, null), [3, 3]);
    assert.deepEqual(lost('fury', null), [3, 4]);
    assert.deepEqual(lost(null, 'fury'), [4, 3]);
    assert.deepEqual(lost('stone', null), [2, 3]);
    assert.deepEqual(lost('fury', 'stone'), [3, 3]);
  });

  test('an aura and a potion add up', () => {
    const state = setup('thief', 'orc', { pos: [4, 5], fighters: [{ potion: 'rage', aura: 'fury' }, {}] });
    const { slots } = resolveRound(state, [['attack', 'potion', 'attack', 'back', 'back'], WAIT]);
    assert.deepEqual(slots.map((s) => s.fighters[1].hp).slice(0, 3), [17, 17, 12]);
  });

  test('an aura is gone after its round', () => {
    for (let seed = 0; seed < 200; seed += 1) {
      const before = setup('knight', 'orc', { rng: seed, fighters: [{ aura: 'fury' }, { aura: 'stone' }] });
      const { state } = resolveRound(before, [WAIT, WAIT]);
      state.fighters.forEach(({ aura }, who) => {
        assert.equal(aura, state.drew[who]?.kind === 'aura' ? state.drew[who].id : null);
      });
    }
  });

  test('energy comes back every round', () => {
    for (let seed = 0; seed < 40; seed += 1) {
      const start = createMatch({ characters: ['knight', 'zombie'], seed });
      start.fighters.forEach((f) => { f.energy = 0; });
      const { state } = resolveRound(start, [WAIT, WAIT]);
      assert.equal(state.round, 2);
      state.fighters.forEach(({ energy, aura }) => assert.equal(energy, 2 + (aura === 'vigor' ? AURAS.vigor.energy : 0)));
    }
  });

  test('vigor goes above the maximum, but only for its round and its fighter', () => {
    const state = [...Array(500).keys()].map((seed) => createMatch({ characters: ['mage', 'knight'], seed }))
      .find(({ fighters: [mage, knight] }) => mage.aura === 'vigor' && knight.aura !== 'vigor');
    const normal = CHARACTERS.mage.energy;
    const boosted = normal + AURAS.vigor.energy;
    assert.deepEqual(state.fighters.map((f) => [f.energy, f.maxEnergy]), [[boosted, boosted], [normal, normal]]);
    assert.equal(inspectPlan(state.fighters[0], ['back', 'forward']).energy, boosted, 'moving does not waste it');
    assert.equal(isCompletePlan(state.fighters[0], ['special', 'special', 'back', 'back', 'back']), true);
    resolveRound(state, [WAIT, WAIT]).state.fighters.forEach((f) => {
      const most = f.aura === 'vigor' ? boosted : normal;
      assert.deepEqual([f.energy, f.maxEnergy], [most, most]);
    });
  });
});

describe('the draw before a round', () => {
  const rounds = (check) => {
    for (let seed = 0; seed < 1500; seed += 1) {
      let state = createMatch({ characters: ['knight', 'zombie'], seed });
      check(state, null);
      for (let round = 2; round <= 4; round += 1) {
        const before = state;
        // Player 1 drinks whatever there is, player 2 never does.
        state = resolveRound(before, [plan(...(before.fighters[0].potion ? ['potion'] : [])), WAIT]).state;
        check(state, before);
      }
    }
  };
  const label = (drawn) => (drawn ? `${drawn.kind} ${drawn.id}` : 'nothing');

  test('everybody can draw everything in every round, also nothing', () => {
    const counts = {};
    let total = 0;
    rounds(({ round, drew }) => {
      total += 1;
      drew.forEach((drawn, who) => {
        const key = `player ${who + 1}, round ${round}`;
        counts[key] ??= {};
        counts[key][label(drawn)] = (counts[key][label(drawn)] || 0) + 1;
      });
    });
    assert.equal(Object.keys(counts).length, 8);
    assert.deepEqual([...new Set(EXTRAS_DRAW.map((entry) => entry?.kind))], ['potion', 'aura', undefined]);
    Object.entries(counts).forEach(([key, seen]) => new Set(EXTRAS_DRAW.map(label)).forEach((what) => {
      const expected = EXTRAS_DRAW.filter((entry) => label(entry) === what).length / EXTRAS_DRAW.length;
      assert.ok(Math.abs(seen[what] / (total / 4) - expected) < 0.04, `${key}: ${what} ${seen[what]} of ${total / 4}`);
    }));
  });

  test('the players draw independently of each other', () => {
    const pairs = {};
    let total = 0;
    rounds(({ drew }) => {
      total += 1;
      const pair = drew.map((drawn) => drawn?.kind ?? 'nothing').join(' and ');
      pairs[pair] = (pairs[pair] || 0) + 1;
    });
    const share = (kind) => EXTRAS_DRAW.filter((entry) => (entry?.kind ?? 'nothing') === kind).length / EXTRAS_DRAW.length;
    ['potion', 'aura', 'nothing'].forEach((mine) => ['potion', 'aura', 'nothing'].forEach((theirs) => {
      const seen = pairs[`${mine} and ${theirs}`] / total;
      assert.ok(Math.abs(seen - share(mine) * share(theirs)) < 0.03, `${mine} and ${theirs}: ${seen}`);
    }));
  });

  test('can be switched off, for a match without potions and auras', () => {
    for (let seed = 0; seed < 100; seed += 1) {
      let state = createMatch({ characters: ['thief', 'orc'], seed, extras: false });
      while (state.winner === null) {
        assert.deepEqual(state.drew, [null, null]);
        assert.deepEqual(beforeDraw(state), state);
        state.fighters.forEach((fighter) => {
          assert.equal(fighter.potion, null);
          assert.equal(fighter.aura, null);
          assert.equal(fighter.maxEnergy, CHARACTERS[fighter.character].energy);
          assert.ok(!availableCommands(fighter).some(({ kind }) => kind === 'potion'));
        });
        state = resolveRound(state, [WAIT, WAIT]).state;
      }
    }
  });

  test('a potion stays until it is drunk or replaced by another one', () => {
    let replaced = 0;
    rounds((state, before) => {
      if (!before) return;
      assert.deepEqual(state.kept, [null, before.fighters[1].potion], 'player 1 has just drunk it');
      state.fighters.forEach(({ potion }, who) => {
        assert.equal(potion, state.drew[who]?.kind === 'potion' ? state.drew[who].id : state.kept[who]);
      });
      if (state.kept[1] && state.kept[1] !== state.fighters[1].potion) replaced += 1;
    });
    assert.ok(replaced > 100);
  });

  test('having a potion does not change what anybody draws', () => {
    const outcome = (potion) => {
      const state = setup('knight', 'zombie', { rng: 5, fighters: [{}, { potion }] });
      const next = resolveRound(state, [plan('potion'), WAIT]).state;
      return [next.drew, next.rng];
    };
    assert.deepEqual(outcome('rage'), outcome(null));
  });

  test('the state before the draw hides everything new and nothing else', () => {
    rounds((state, before) => {
      beforeDraw(state).fighters.forEach((fighter, who) => {
        const now = state.fighters[who];
        const energy = CHARACTERS[fighter.character].energy;
        assert.deepEqual(fighter, {
          ...now, aura: null, potion: state.kept[who], maxEnergy: energy, energy: now.energy - (now.aura === 'vigor' ? AURAS.vigor.energy : 0),
        });
        if (!before) assert.equal(fighter.potion, null);
      });
    });
  });
});

describe('end of the match', () => {
  test('the round stops as soon as somebody falls', () => {
    const state = setup('knight', 'zombie', { fighters: [{}, { hp: 3 }] });
    const result = resolveRound(state, [plan('attack'), plan('forward')]);
    assert.equal(result.slots.length, 1);
    assert.equal(result.state.winner, 0);
    assert.throws(() => resolveRound(result.state, [WAIT, WAIT]), /over/);
  });

  test('falling together is a draw', () => {
    const state = setup('knight', 'knight', { fighters: [{ hp: 1 }, { hp: 1 }] });
    assert.equal(resolveRound(state, [plan('attack'), plan('attack')]).state.winner, DRAW);
  });

  test('poison can finish a fighter', () => {
    const state = setup('zombie', 'orc', { pos: [0, 5], fighters: [{}, { hp: 1, poison: 2 }] });
    assert.equal(resolveRound(state, [WAIT, WAIT]).state.winner, 0);
  });

  test('sudden death grows every round from round five', () => {
    assert.deepEqual([4, 5, 6, 7].map(suddenDeathDamage), [0, 1, 2, 3]);
    const result = resolveRound(setup('knight', 'orc', { pos: [0, 5], round: 6 }), [WAIT, WAIT]);
    assert.equal(result.suddenDeath, 2);
    assert.deepEqual(result.state.fighters.map((f) => f.hp), [hp('knight') - 2, hp('orc') - 2]);
  });

  test('if sudden death takes both, the healthier one wins', () => {
    const last = (first, second) => resolveRound(
      setup('knight', 'knight', { pos: [0, 5], round: 9, fighters: [{ hp: first }, { hp: second }] }),
      [WAIT, WAIT],
    ).state.winner;
    assert.equal(last(3, 2), 0);
    assert.equal(last(2, 3), 1);
    assert.equal(last(3, 3), DRAW);
  });

  test('every match ends, even if nobody ever attacks', () => {
    let state = createMatch({ characters: ['knight', 'zombie'], seed: 5 });
    while (state.winner === null) state = resolveRound(state, [WAIT, WAIT]).state;
    assert.ok(state.round < 12);
  });
});

describe('determinism', () => {
  test('random matches keep every rule and replay identically', () => {
    let seed = 99;
    const random = () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    const randomPlan = (fighter) => {
      let result = [];
      while (!isCompletePlan(fighter, result)) {
        const options = availableCommands(fighter).filter((c) => inspectPlan(fighter, [...result, c.id]).ok);
        result = [...result, options[Math.floor(random() * options.length)].id];
      }
      return result;
    };
    for (const first of CHARACTER_IDS) {
      for (const second of CHARACTER_IDS) {
        for (let game = 0; game < 20; game += 1) {
          let state = createMatch({ characters: [first, second], seed: game });
          while (state.winner === null) {
            const snapshot = structuredClone(state);
            const plans = state.fighters.map(randomPlan);
            const result = resolveRound(state, plans);
            assert.deepEqual(state, snapshot, 'the input state must not change');
            assert.deepEqual(resolveRound(state, plans, true).state, result.state);
            assert.equal(checksum(resolveRound(state, plans).state), checksum(result.state));
            for (const { fighters } of result.slots) {
              assert.ok(fighters[0].pos >= 0 && fighters[0].pos < fighters[1].pos && fighters[1].pos < RULES.tiles);
              fighters.forEach((f) => assert.ok(f.energy >= 0 && f.energy <= f.maxEnergy));
            }
            state = result.state;
          }
        }
      }
    }
  });
});
