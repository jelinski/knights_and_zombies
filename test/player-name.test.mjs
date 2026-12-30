import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_NAME_LENGTH, cleanName } from '../js/player-name.js';

test('normal names stay as they are', () => {
  ['Anna', 'Żółć', 'other_player', 'Jan 2', '<b>Bob</b>', '🐸'].forEach((name) => assert.equal(cleanName(name), name));
});

test('spaces around and inside a name are tidied up', () => {
  assert.equal(cleanName('  Anna \n  Maria '), 'Anna Maria');
  assert.equal(cleanName('   '), '');
});

test('names are short, also when the other player sends a long one', () => {
  assert.equal(cleanName('x'.repeat(1000)).length, MAX_NAME_LENGTH);
  assert.equal([...cleanName('🐸'.repeat(50))].length, MAX_NAME_LENGTH);
});

test('invisible characters are removed', () => {
  assert.equal(cleanName('An\u0000na\u202E\u200B'), 'Anna');
  assert.equal(cleanName('\u200B\u202E'), '');
});

test('anything that is not text counts as no name', () => {
  [undefined, null, 5, {}, ['Anna']].forEach((value) => assert.equal(cleanName(value), ''));
});
