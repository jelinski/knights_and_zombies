/**
 * A tiny synthesizer that writes sound into an array, the way pixels.js paints
 * pictures. It needs no browser, so sounds can be checked by unit tests.
 */

/** Samples per second. Enough for retro sounds, and quick to compute on a phone. */
export const RATE = 32000;

/** Rounds off the jumps of saw and pulse waves, which would whistle otherwise (PolyBLEP). */
function soften(phase, step) {
  if (phase < step) {
    const x = phase / step;
    return x + x - x * x - 1;
  }
  if (phase > 1 - step) {
    const x = (phase - 1) / step;
    return x * x + x + x + 1;
  }
  return 0;
}

const WAVES = {
  sine: (phase) => Math.sin(2 * Math.PI * phase),
  // A sine with its tops squashed. The overtones keep low hits audible on phone speakers.
  punch: (phase) => Math.tanh(3 * Math.sin(2 * Math.PI * phase)),
  triangle: (phase) => 1 - 4 * Math.abs(Math.round(phase - 0.25) - (phase - 0.25)),
  saw: (phase, step) => 2 * phase - 1 - soften(phase, step),
  pulse: (phase, step, width) => (phase < width ? 2 - 2 * width : -2 * width)
    + soften(phase, step) - soften((phase + 1 - width) % 1, step),
};

const SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Number of a note as in MIDI: 'A4' is 69, 'C#5' is 73. */
export function noteNumber(name) {
  const [, letter, sharp, octave] = /^([A-G])(#?)(\d)$/.exec(name);
  return SEMITONES[letter] + (sharp ? 1 : 0) + (Number(octave) + 1) * 12;
}

export const frequency = (note) => 440 * 2 ** (((typeof note === 'string' ? noteNumber(note) : note) - 69) / 12);

export class Samples {
  /** @param loop  what sounds past the end is added to the beginning, for seamless loops */
  constructor(length, { loop = false } = {}) {
    this.data = new Float32Array(length);
    this.loop = loop;
    this.seed = 0x2f6e2b1;
  }

  /** Calls next(progress) for every sample and shapes the result: a quick start, a fading body, a soft end. */
  write(at, length, { volume = 0.5, attack = 0.004, fade = 0, release = 0.01 }, next) {
    const { data, loop } = this;
    const start = Math.round(at * RATE);
    const count = Math.round(length * RATE);
    const rise = Math.max(1, attack * RATE);
    const fall = Math.max(1, release * RATE);
    const shrink = Math.exp(-fade / count);
    let level = volume;
    for (let i = 0; i < count; i += 1) {
      let index = start + i;
      if (index >= data.length) {
        if (!loop) return this;
        index %= data.length;
      }
      data[index] += next(i / count) * level * Math.min(1, i / rise, (count - i) / fall);
      level *= shrink;
    }
    return this;
  }

  /**
   * A note, or a sound that slides from one frequency to another.
   * @param fade     0 keeps the volume, 5 sounds like something plucked or struck
   * @param vibrato  how far the pitch wobbles, 0.01 is one percent
   */
  tone({ at = 0, length, from, to = from, wave = 'pulse', width = 0.5, vibrato = 0, ...shape }) {
    const paint = WAVES[wave];
    const slide = (to / from) ** (1 / (length * RATE));
    let step = from / RATE;
    let phase = 0;
    let time = 0;
    return this.write(at, length, shape, () => {
      const value = paint(phase, step, width);
      phase += vibrato ? step * (1 + vibrato * Math.sin(time * 34)) : step;
      if (phase >= 1) phase -= 1;
      step *= slide;
      time += 1 / RATE;
      return value;
    });
  }

  /**
   * Filtered noise: wind, thuds, splashes, cymbals.
   * @param kind   'low' lets through what is below the frequency, 'high' above, 'band' around it
   * @param focus  how narrow the filter is
   */
  noise({ at = 0, length, from, to = from, kind = 'band', focus = 1, ...shape }) {
    const damping = 1 / focus;
    let [low, band, a1, a2, a3] = [0, 0, 0, 0, 0];
    let i = 0;
    return this.write(at, length, shape, (progress) => {
      if (i % 32 === 0) {
        const g = Math.tan((Math.PI * Math.min(from * (to / from) ** progress, RATE * 0.45)) / RATE);
        a1 = 1 / (1 + g * (g + damping));
        a2 = g * a1;
        a3 = g * a2;
      }
      i += 1;
      this.seed ^= this.seed << 13;
      this.seed ^= this.seed >>> 17;
      this.seed ^= this.seed << 5;
      const input = this.seed / 2 ** 31;
      const rest = input - low;
      const v1 = a1 * band + a2 * rest;
      const v2 = low + a2 * band + a3 * rest;
      band = 2 * v1 - band;
      low = 2 * v2 - low;
      if (kind === 'low') return v2;
      return kind === 'band' ? v1 * damping : input - damping * v1 - v2;
    });
  }

  /** The dull part of every hit: a tone that drops quickly. */
  thump({ at = 0, length = 0.15, from = 170, to = 50, volume = 0.9 }) {
    return this.tone({ at, length, from, to, wave: 'punch', volume, attack: 0.002, fade: 3.5 });
  }

  /** Several tones that ring together: metal, bells, magic. */
  ring({ at = 0, length, tones, volume = 0.3, fade = 5, wave = 'sine', attack = 0.002 }) {
    tones.forEach((from, i) => this.tone({
      at, length: length * (1 - (i * 0.5) / tones.length), from, wave, volume: volume / (1 + i * 0.35), fade, attack,
    }));
    return this;
  }

  /** Notes one after the other: 'C5 E5 . G5'. A dot holds the note before, a dash is a pause. */
  melody(notes, { at = 0, beat, ...sound }) {
    const list = notes.trim().split(/\s+/);
    list.forEach((note, i) => {
      if (note === '.' || note === '-') return;
      let beats = 1;
      while (list[i + beats] === '.') beats += 1;
      this.tone({ ...sound, at: at + i * beat, length: beats * beat, from: frequency(note) });
    });
    return this;
  }

  peak() {
    return this.data.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
  }

  scale(factor) {
    for (let i = 0; i < this.data.length; i += 1) this.data[i] *= factor;
    return this;
  }
}
