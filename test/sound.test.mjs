import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTERS, CHARACTER_IDS, POTIONS } from '../js/engine/characters.js';
import { blockSound, hitSound, moveSound, swingSound } from '../js/sound/cues.js';
import { EFFECT_NAMES, renderEffect } from '../js/sound/effects.js';
import { THEMES, chordNotes, renderTheme } from '../js/sound/music.js';
import { RATE, Samples, frequency, noteNumber } from '../js/sound/samples.js';

const words = (text) => text.trim().split(/\s+/);
const loudness = (data) => Math.sqrt(data.reduce((sum, value) => sum + value * value, 0) / data.length);
const peak = (data) => data.reduce((max, value) => Math.max(max, Math.abs(value)), 0);

/** What a phone speaker leaves over: everything below about 300 Hz gets lost. */
function onPhone(data) {
  const w = (2 * Math.PI * 300) / RATE;
  const alpha = Math.sin(w) / Math.SQRT2;
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  return data.map((x) => {
    const y = (((1 + Math.cos(w)) / 2) * (x - 2 * x1 + x2) + 2 * Math.cos(w) * y1 - (1 - alpha) * y2) / (1 + alpha);
    [x2, x1, y2, y1] = [x1, x, y1, y];
    return y;
  });
}

describe('synthesizer', () => {
  test('notes have the right pitch', () => {
    assert.equal(noteNumber('A4'), 69);
    assert.equal(frequency('A4'), 440);
    assert.equal(frequency('A5'), 880);
    assert.ok(Math.abs(frequency('C5') - 523.25) < 0.01);
    const { data } = new Samples(RATE).tone({ length: 1, from: 440, wave: 'sine' });
    let upwards = 0;
    for (let i = 1; i < data.length; i += 1) if (data[i - 1] < 0 && data[i] >= 0) upwards += 1;
    assert.ok(Math.abs(upwards - 440) <= 1, `${upwards} Hz`);
  });

  test('a loop adds what sounds past its end to the beginning', () => {
    const sound = { at: 0.05, length: 0.1, from: 300 };
    assert.ok(peak(new Samples(RATE / 10, { loop: true }).tone(sound).data.slice(0, RATE / 25)) > 0.1);
    assert.equal(peak(new Samples(RATE / 10).tone(sound).data.slice(0, RATE / 25)), 0);
  });
});

describe('sound effects', () => {
  test('are valid, not too loud, end silently and can be heard on a phone', () => {
    for (const name of EFFECT_NAMES) {
      const data = renderEffect(name);
      assert.ok(data.every(Number.isFinite), name);
      assert.ok(peak(data) > 0.1 && peak(data) <= 1.001, `${name}: peak ${peak(data)}`);
      assert.ok(Math.abs(data.at(-1)) < 0.01, `${name} ends with a click`);
      assert.ok(peak(onPhone(data)) > peak(data) * 0.3, `${name} gets lost on a phone`);
    }
  });

  test('exist for everything that happens in the arena', () => {
    const used = ['bump', 'windup', 'poison', 'drink', 'fall', 'bell', 'win', 'lose', 'draw', 'pick', 'drop', 'refuse', 'ready', 'tick', 'reveal', 'dud', ...Object.keys(POTIONS)];
    for (const id of CHARACTER_IDS) {
      for (const command of CHARACTERS[id].commands) {
        if (command.kind === 'attack') used.push(swingSound(command), hitSound(command));
        if (command.kind === 'block') used.push(blockSound(id));
        if (command.step) used.push(moveSound(command));
      }
    }
    for (const name of used) assert.ok(EFFECT_NAMES.includes(name), `no sound called ${name}`);
    assert.deepEqual(EFFECT_NAMES.filter((name) => !used.includes(name)), []);
  });
});

describe('music', () => {
  test('there is a piece for the menu and every arena, and its parts fit together', () => {
    assert.deepEqual(Object.keys(THEMES).sort(), ['menu', ...CHARACTER_IDS].sort());
    for (const [name, theme] of Object.entries(THEMES)) {
      const chords = words(theme.chords);
      const melody = words(theme.melody);
      assert.equal(melody.length, chords.length * 8, name);
      for (const part of ['bass', 'arp', 'kick', 'snare', 'hat']) assert.equal(theme[part].length, 16, `${name} ${part}`);
      // On the strong beats the melody plays a note of the chord, so it never sounds wrong.
      chords.forEach((chord, bar) => [0, 4].forEach((beat) => {
        let at = bar * 8 + beat;
        while (melody[at] === '.') at -= 1;
        if (melody[at] === '-') return;
        const fits = chordNotes(chord).some((note) => (noteNumber(melody[at]) - note) % 12 === 0);
        assert.ok(fits, `${name}, bar ${bar + 1}: ${melody[at]} over ${chord}`);
      }));
    }
  });

  test('all pieces are equally loud and loop without a click', async () => {
    for (const name of Object.keys(THEMES)) {
      const { calm, action } = await renderTheme(name);
      assert.equal(calm.length, action.length);
      const both = calm.map((value, i) => value + action[i]);
      assert.ok(Math.abs(loudness(both) - 0.14) < 0.02, `${name}: ${loudness(both)}`);
      assert.ok(peak(both) < 1, name);
      for (const layer of [calm, action]) assert.ok(Math.abs(layer[0] - layer.at(-1)) < 0.05, name);
    }
  });
});
