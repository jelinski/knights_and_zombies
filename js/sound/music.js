/**
 * One piece of music per arena and one for the menu, 16 bars that repeat. Each
 * has two layers of the same length: `calm` plays all the time, `action` joins in
 * while a round is acted out. The menu always plays both.
 */
import { RATE, Samples, frequency, noteNumber } from './samples.js';

const STEPS = 16;

/**
 * chords   one per bar
 * melody   eight notes per bar: a dot holds the note before, a dash is a pause
 * bass     sixteen steps: R root, 5 fifth, 8 octave
 * arp      sixteen steps: 0 1 2 the notes of the chord from the bottom up, 3 the octave
 * kick, snare, hat   sixteen steps: x hits, o hits softly
 */
export const THEMES = {
  // Menu: setting out for an adventure.
  menu: {
    tempo: 96,
    chords: 'C G Am F  C G F G  Am Em F C  F C F G',
    melody: `
      E5 . . G5 C6 . G5 .      B5 . . A5 G5 . D5 .      C6 . . B5 A5 . E5 .      A5 . . G5 F5 . C5 .
      E5 . . G5 C6 . E6 .      D6 . . C6 B5 . G5 .      A5 . C6 . A5 . F5 .      G5 . . . D5 . - -
      A5 . . B5 C6 . A5 .      G5 . . A5 B5 . G5 .      F5 . . G5 A5 . F5 .      E5 . G5 . C5 . . .
      A5 . A5 B5 C6 . A5 .     G5 . G5 A5 G5 . E5 .     F5 . A5 . C6 . D6 .      B5 . . A5 B5 . - -`,
    bass: 'R.....5.R...5...',
    arp: '0.1.2.3.2.3.2.1.',
    kick: 'o.......o.......',
    snare: '....o.......o..o',
    hat: 'o.o.o.o.o.o.o.o.',
    lead: { wave: 'pulse', width: 0.4 },
  },
  // Castle: a proud march.
  knight: {
    tempo: 112,
    chords: 'D C G D  D C G A  Bm G D A  G A D D',
    melody: `
      D5 . D5 E5 F#5 . A5 .    G5 . E5 . C5 . E5 .      D5 . G5 . B5 . A5 G5     F#5 . E5 . D5 . . .
      D5 . D5 E5 F#5 . A5 .    G5 . E5 . G5 . C6 .      B5 . A5 . G5 . F#5 G5    E5 . F#5 . E5 . . .
      F#5 . D5 . B4 . D5 .     G5 . F#5 . D5 . B4 .     A5 . F#5 . A5 . D6 .     C#6 . B5 . A5 . . .
      B5 . B5 A5 G5 . B5 .     A5 . A5 G5 E5 . C#5 .    D5 . F#5 . A5 . F#5 .    D5 . . . . . - -`,
    bass: 'R...5...R...5.8.',
    arp: '0...1.2.0...1.2.',
    kick: 'x.......x.o.....',
    snare: '....x..o....x.oo',
    hat: 'x...x...x...x...',
    lead: { wave: 'pulse', width: 0.25 },
  },
  // Cemetery: slow and creepy.
  zombie: {
    tempo: 92,
    chords: 'Am Am Dm Am  F Dm E E  Am F Dm E  Am F E Am',
    melody: `
      A4 . . C5 E5 . . .       E5 . D5 . C5 . B4 .      F5 . . D5 A4 . . .       E5 . C5 . A4 . . .
      A4 . C5 . F5 . . E5      D5 . . F5 D5 . A4 .      G#4 . B4 . E5 . . .      B4 . D5 . G#4 . . .
      E5 . . G#5 A5 . E5 .     F5 . . A5 C6 . A5 .      D5 . F5 . A5 . F5 .      E5 . . F5 E5 . B4 .
      C5 . . E5 A5 . E5 .      F5 . E5 . C5 . A4 .      B4 . C5 . B4 . G#4 .     A4 . . . . . - -`,
    bass: 'R.......5.......',
    arp: '..0...2...1...3.',
    kick: 'x.........x.....',
    snare: '........x.......',
    hat: '..o...o...o...oo',
    lead: { wave: 'triangle', vibrato: 0.012 },
  },
  // Library: a music box and a riddle.
  mage: {
    tempo: 100,
    chords: 'Em C Am B  Em C D B  C D Em G  Am C B B',
    melody: `
      B5 . G5 . E5 . F#5 G5    E5 . . . C5 . E5 .       A5 . E5 . C5 . D5 E5     D#5 . . . F#5 . B4 .
      B5 . G5 . E5 . G5 .      C6 . B5 . G5 . E5 .      A5 . F#5 . D5 . F#5 .    B5 . . . D#5 . F#5 .
      G5 . . E5 C5 . G5 .      F#5 . . D5 A4 . F#5 .    G5 . F#5 . E5 . B4 .     D5 . G5 . B5 . . .
      C6 . B5 . A5 . E5 .      G5 . E5 . C5 . E5 .      F#5 . D#5 . B4 . D#5 .   F#5 . . . B5 . - -`,
    bass: 'R.......R...5...',
    arp: '0.1.2.3.2.1.2.1.',
    kick: 'x.....o...x.....',
    snare: '....o.......x...',
    hat: 'x.o.x.o.x.o.x.o.',
    lead: { wave: 'pulse', width: 0.125 },
  },
  // Forest: a quick folk dance.
  thief: {
    tempo: 126,
    chords: 'Dm C Dm G  Dm C Am Dm  F C G Dm  F C Am Dm',
    melody: `
      D5 . F5 E5 D5 . A4 .     C5 . E5 D5 C5 . G4 .     D5 . F5 . A5 . G5 F5     G5 . D5 . B4 . . .
      D5 . F5 E5 D5 . A4 .     C5 . E5 . G5 . E5 .      A5 . G5 . E5 . C5 .      D5 . . . D5 . - -
      A5 . A5 G5 F5 . C5 .     G5 . G5 F5 E5 . C5 .     B5 . A5 . G5 . D5 .      F5 . E5 . D5 . . .
      A5 . C6 . A5 . F5 .      G5 . E5 . C5 . E5 .      E5 . C5 . A4 . C5 .      D5 . . . . . - -`,
    bass: 'R.....5.R.....8.',
    arp: '0.2.1.2.0.2.1.2.',
    kick: 'x.....x.x.......',
    snare: '....x.......x..o',
    hat: 'x.xxx.x.x.xxx.x.',
    lead: { wave: 'pulse', width: 0.33 },
  },
  // War camp: drums, drums, drums.
  orc: {
    tempo: 104,
    chords: 'Em Em F Em  Em G F Em  Am G F Em  F G Em Em',
    melody: `
      E4 . E4 . G4 . E4 .      B4 . A4 . G4 . E4 .      F4 . F4 . A4 . C5 .      B4 . . . E4 . . .
      E4 . E4 . G4 . B4 .      D5 . B4 . G4 . B4 .      C5 . A4 . F4 . A4 .      G4 . . . E4 . . .
      E5 . C5 . A4 . C5 .      D5 . B4 . G4 . D5 .      C5 . A4 . F4 . C5 .      B4 . G4 . E4 . . .
      F4 . A4 . C5 . F5 .      D5 . B4 . D5 . G5 .      E5 . B4 . G4 . B4 .      E4 . . . . . - -`,
    bass: 'R..R..R.R..R..5.',
    arp: '0.......2.......',
    kick: 'x..x..x.x..x..x.',
    snare: '....x.......x.xx',
    hat: 'o...o...o...o...',
    lead: { wave: 'saw' },
  },
};

const words = (text) => text.trim().split(/\s+/);

/** Notes of a chord such as 'F' or 'F#m', in the octave below the middle C. */
export function chordNotes(name) {
  const [, root, minor] = /^([A-G]#?)(m?)$/.exec(name);
  const note = noteNumber(`${root}3`);
  return [note, note + (minor ? 3 : 4), note + 7];
}

/** Takes a break now and then, so that the game never stutters while music is being made. */
function createPauses() {
  let since = performance.now();
  return async () => {
    if (performance.now() - since < 6) return;
    await new Promise((resolve) => { setTimeout(resolve); });
    since = performance.now();
  };
}

/** @returns {Promise<{calm: Float32Array, action: Float32Array}>} */
export async function renderTheme(name) {
  const { tempo, chords, melody, bass, arp, kick, snare, hat, lead } = THEMES[name];
  const bars = words(chords);
  // Whole samples per step keep the loop exact.
  const step = Math.round((RATE * 60) / tempo / 4) / RATE;
  const length = Math.round(bars.length * STEPS * step * RATE);
  const calm = new Samples(length, { loop: true });
  const action = new Samples(length, { loop: true });
  const pause = createPauses();

  for (const [bar, chord] of bars.entries()) {
    const notes = chordNotes(chord);
    const low = { R: notes[0] - 12, 5: notes[2] - 12, 8: notes[0] };
    const high = [...notes, notes[0] + 12].map((note) => note + 12);
    for (let i = 0; i < STEPS; i += 1) {
      const at = (bar * STEPS + i) * step;
      if (bass[i] !== '.') calm.tone({ at, length: step * 3.5, from: frequency(low[bass[i]]), width: 0.3, volume: 0.17, fade: 1.6, release: 0.03 });
      if (arp[i] !== '.') calm.tone({ at, length: step * 5, from: frequency(high[arp[i]]), wave: 'triangle', volume: 0.16, fade: 5, release: 0.03 });
      // The driving bass of the action layer.
      if (i % 2 === 0) action.tone({ at, length: step * 1.6, from: frequency(low.R), width: 0.5, volume: 0.1, fade: 2 });
      if (kick[i] !== '.') action.thump({ at, length: 0.15, from: 240, to: 50, volume: kick[i] === 'x' ? 0.45 : 0.28 });
      if (snare[i] !== '.') action.noise({ at, length: 0.13, from: 1700, focus: 0.7, volume: snare[i] === 'x' ? 0.5 : 0.25, fade: 5 });
      if (hat[i] !== '.') action.noise({ at, length: 0.045, from: 8000, kind: 'high', volume: hat[i] === 'x' ? 0.12 : 0.07, fade: 4 });
      await pause();
    }
    const phrase = words(melody).slice(bar * 8, bar * 8 + 8).join(' ');
    const at = bar * STEPS * step;
    calm.melody(phrase, { at, beat: step * 2, wave: 'triangle', volume: 0.15, attack: 0.012, fade: 1.2, release: 0.04 });
    action.melody(phrase, { at, beat: step * 2, volume: 0.13, attack: 0.008, fade: 0.8, release: 0.03, ...lead });
    await pause();
  }

  // All pieces are equally loud.
  let energy = 0;
  let peak = 0;
  for (let i = 0; i < length; i += 1) {
    const sum = calm.data[i] + action.data[i];
    energy += sum * sum;
    peak = Math.max(peak, Math.abs(sum));
  }
  const factor = Math.min(0.14 / Math.sqrt(energy / length), 0.95 / peak);
  return { calm: calm.scale(factor).data, action: action.scale(factor).data };
}
