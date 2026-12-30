import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { GLYPHS } from '../js/art/lettering.js';
import { LEVELS } from '../js/computer.js';
import {
  AURAS, CHARACTERS, CHARACTER_IDS, POTIONS, POTION_COMMAND,
} from '../js/engine/characters.js';
import { RULES } from '../js/engine/engine.js';
import { LANGUAGES, commandName, findLanguage } from '../js/language/index.js';

const { en, pl } = LANGUAGES;

/** All texts with their path, e.g. ['menu.back', 'Back to menu']. */
function entries(value, path = []) {
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, child]) => entries(child, [...path, key]));
  }
  return [[path.join('.'), value]];
}

/** Every sentence a language can produce about the fighters, commands, potions, auras and rules. */
function sentences(texts) {
  const list = entries(texts).filter(([, value]) => typeof value === 'string');
  const add = (name, value) => (Array.isArray(value) ? value : [value]).forEach((text) => list.push([name, text]));
  const resources = ['energy', 'mana'];

  Object.values(POTIONS).forEach((potion) => add(`potions.${potion.id}`, texts.potions[potion.id].effect(potion)));
  Object.values(AURAS).forEach((aura) => [true, false].forEach((you) => (
    add(`auras.${aura.id}`, texts.auras[aura.id].effect(aura, { you, character: 'orc', name: '' }))
  )));
  add('hp', texts.hp(20));
  add('slots', texts.slots(2));
  resources.forEach((resource) => {
    add('resource', texts.resource(5, resource));
    add('resourceOf', texts.resourceOf(2, 5, resource));
    add('plan.left', texts.plan.left(2, 5, resource));
    add('plan.refusals.energy', texts.plan.refusals.energy(resource));
  });
  add('plan.refusals.slots', texts.plan.refusals.slots());
  add('plan.refusals.potion', texts.plan.refusals.potion());
  [true, false].forEach((computer) => add('plan.fill', texts.plan.fill(RULES.slots, computer)));
  add('plan.suddenDeath', texts.plan.suddenDeath(1));
  add('plan.slot', texts.plan.slot(1, texts.commands.back));
  [1, 2].forEach((n) => add('friend.step', texts.friend.step(n)));
  add('help.steps', texts.help.steps(RULES));
  add('help.tips', texts.help.tips(RULES));
  add('story.round', texts.story.round(1));
  add('story.poisoned', texts.story.poisoned(3));
  add('story.suddenDeath', texts.story.suddenDeath(2));

  const player = (character) => ({ character, name: '' });
  CHARACTER_IDS.forEach((id) => {
    add('select.about', texts.select.about(id));
    add('select.confirm', texts.select.confirm(id));
    add('story.you', texts.story.you(texts.fighters[id].name));
    [1, 2, 5].forEach((n) => add('plan.distance', texts.plan.distance(player(id), n)));
    CHARACTER_IDS.forEach((other) => {
      add('result.winText', texts.result.winText(player(id), player(other), 4));
      add('result.loseText', texts.result.loseText(player(id), player(other), 4));
    });
    CHARACTERS[id].commands.forEach((command) => add(`describe.${id}.${command.id}`, texts.describe(command)));
    [true, false].forEach((you) => {
      const who = { you, ...player(id) };
      add('story.windup', texts.story.windup(who));
      add('story.poison', texts.story.poison(who, 1));
      Object.keys(POTIONS).forEach((potion) => add('story.drink', texts.story.drink(who, potion)));
      CHARACTERS[id].commands.filter(({ kind }) => kind === 'attack').forEach((command) => {
        [['hit', 3], ['miss', 0], ['dodged', 0], ['blocked', 0], ['blocked', 1]].forEach(([result, damage]) => {
          add(`story.strike.${id}.${command.id}`, texts.story.strike(who, command.id, result, damage));
        });
      });
    });
  });
  return list;
}

describe('texts', () => {
  test('all languages have the same texts', () => {
    const shape = (texts) => entries(texts).map(([path, value]) => `${path}: ${typeof value}`).sort();
    Object.values(LANGUAGES).forEach((texts) => assert.deepEqual(shape(texts), shape(en)));
  });

  test('every text is complete', () => {
    Object.values(LANGUAGES).forEach((texts) => sentences(texts).forEach(([path, text]) => {
      assert.equal(typeof text, 'string', `${texts.name}: ${path}`);
      assert.ok(text.length > 1, `${texts.name}: ${path} is empty`);
      assert.doesNotMatch(text, /undefined|NaN|null|\[object/, `${texts.name}: ${path}`);
    }));
  });

  test('nothing is left untranslated', () => {
    // This is the same word in both.
    const same = ['fighters.zombie.name'];
    const polish = sentences(pl);
    sentences(en).forEach(([path, text], i) => {
      assert.equal(polish[i][0], path);
      if (!same.includes(path)) assert.notEqual(polish[i][1], text, path);
    });
  });

  test('everything in the game has a name', () => {
    Object.values(LANGUAGES).forEach((texts) => {
      assert.deepEqual(Object.keys(texts.fighters), CHARACTER_IDS);
      assert.deepEqual(Object.keys(texts.potions), Object.keys(POTIONS));
      assert.deepEqual(Object.keys(texts.auras), Object.keys(AURAS));
      assert.deepEqual(Object.keys(texts.select.levels), Object.keys(LEVELS));
      CHARACTER_IDS.forEach((id) => CHARACTERS[id].commands.forEach((command) => {
        assert.ok(texts.fighters[id].commands[command.id] ?? texts.commands[command.id], `${texts.name}: ${id} ${command.id}`);
      }));
    });
    assert.ok(commandName('orc', POTION_COMMAND.id));
  });

  test('the name of a player replaces the fighter', () => {
    const mine = { you: true, character: 'thief', name: 'Bob' };
    const theirs = { you: false, character: 'orc', name: 'Anna' };
    Object.values(LANGUAGES).forEach((texts) => {
      [
        texts.plan.distance(theirs, 3),
        texts.story.windup(theirs),
        texts.story.drink(theirs, 'rage'),
        texts.story.poison(theirs, 1),
        texts.story.strike(theirs, 'special', 'hit', 1),
        texts.result.winText(mine, theirs, 2),
        texts.result.loseText(mine, theirs, 2),
      ].forEach((text) => {
        assert.match(text, /Anna/);
        assert.doesNotMatch(text, /Orc|Ork|the Anna|undefined/i);
      });
      assert.doesNotMatch(texts.story.windup(mine), /Bob/);
    });
    assert.equal(pl.result.winText(mine, theirs, 2), 'Twoja Złodziejka pokonuje gracza Anna w rundzie 2.');
    assert.equal(en.result.loseText(mine, theirs, 2), 'Anna beats your Thief in round 2.');
  });

  test('Polish numbers get the right form of the word', () => {
    const forms = { 1: 'ruch', 2: 'ruchy', 4: 'ruchy', 5: 'ruchów', 11: 'ruchów', 12: 'ruchów', 21: 'ruchów', 22: 'ruchy' };
    Object.entries(forms).forEach(([n, word]) => assert.equal(pl.slots(Number(n)), `${n} ${word}`));
    assert.equal(en.slots(1), '1 slot');
    assert.equal(en.slots(2), '2 slots');
  });

  test('the arena can paint its words in every language', () => {
    Object.values(LANGUAGES).forEach((texts) => Object.values(texts.shouts).forEach((word) => {
      [...word].forEach((letter) => assert.ok(GLYPHS[letter], `${letter} in ${word}`));
    }));
  });
});

describe('choosing the language', () => {
  test('follows the browser', () => {
    assert.equal(findLanguage(null, ['pl-PL', 'en-US']), 'pl');
    assert.equal(findLanguage(null, ['en-GB', 'pl']), 'en');
    assert.equal(findLanguage(null, ['PL']), 'pl');
  });

  test('takes the first language it knows, or else English', () => {
    assert.equal(findLanguage(null, ['de-DE', 'pl', 'en']), 'pl');
    assert.equal(findLanguage(null, ['de', 'fr']), 'en');
    assert.equal(findLanguage(null, []), 'en');
  });

  test('prefers what the player picked, unless it makes no sense', () => {
    assert.equal(findLanguage('en', ['pl-PL']), 'en');
    assert.equal(findLanguage('pl', ['en-US']), 'pl');
    assert.equal(findLanguage('xx', ['pl-PL']), 'pl');
    assert.equal(findLanguage('toString', ['pl-PL']), 'pl');
  });
});
