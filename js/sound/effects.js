/** All sound effects, made from tones and noise. */
import { RATE, Samples } from './samples.js';

const METAL = [830, 1370, 2130, 3190, 4420];

/** seconds, loudness from 0 to 1, and how to make the sound. */
const EFFECTS = {
  /* moving */
  step: [0.3, 0.5, (s) => [0, 0.17].forEach((at) => s.noise({ at, length: 0.06, from: 900, to: 500, volume: 0.7, fade: 4 }).thump({ at, length: 0.06, from: 190, to: 100, volume: 0.35 }))],
  bump: [0.16, 0.45, (s) => s.thump({ length: 0.13, from: 330, to: 150, volume: 0.7 }).noise({ length: 0.06, from: 1100, volume: 0.6, fade: 4 })],
  jump: [0.3, 0.45, (s) => s.tone({ length: 0.2, from: 280, to: 760, wave: 'triangle', volume: 0.5, fade: 1.5 }).noise({ length: 0.26, from: 700, to: 2400, volume: 0.5, attack: 0.05, release: 0.12 })],
  dash: [0.24, 0.5, (s) => s.noise({ length: 0.22, from: 600, to: 3400, focus: 1.5, attack: 0.08, release: 0.08 })],
  fall: [0.5, 0.75, (s) => s.thump({ length: 0.24, from: 230, to: 60 }).noise({ length: 0.12, from: 1000, to: 500, volume: 0.8, fade: 4 }).thump({ at: 0.24, length: 0.16, from: 180, to: 70, volume: 0.4 }).noise({ at: 0.24, length: 0.08, from: 900, volume: 0.4, fade: 4 })],

  /* attacking: the swing peaks shortly before the weapon arrives */
  swing: [0.24, 0.4, (s) => s.noise({ length: 0.22, from: 500, to: 2100, focus: 1.6, attack: 0.12, release: 0.08 })],
  swish: [0.18, 0.38, (s) => s.noise({ length: 0.16, from: 1500, to: 4800, focus: 2, attack: 0.08, release: 0.06 })],
  heave: [0.34, 0.55, (s) => s.noise({ length: 0.32, from: 180, to: 950, focus: 1.4, attack: 0.18, release: 0.1 })],
  windup: [0.55, 0.4, (s) => s.tone({ length: 0.5, from: 95, to: 180, wave: 'saw', volume: 0.3, attack: 0.15, release: 0.15 }).noise({ length: 0.5, from: 400, to: 1200, volume: 0.6, attack: 0.3, release: 0.12 })],
  cast: [0.4, 0.5, (s) => s.noise({ length: 0.38, from: 260, to: 1900, attack: 0.16, release: 0.16 }).tone({ length: 0.3, from: 180, to: 520, wave: 'triangle', volume: 0.3, attack: 0.08, release: 0.1 })],

  /* hitting */
  slash: [0.3, 0.8, (s) => s.noise({ length: 0.1, from: 3200, kind: 'high', volume: 0.5, fade: 4 }).ring({ length: 0.28, tones: [2150, 3350, 4700], volume: 0.22 }).thump({ length: 0.15, from: 280, to: 80, volume: 0.7 })],
  stab: [0.16, 0.7, (s) => s.noise({ length: 0.06, from: 3800, volume: 0.8, fade: 4 }).thump({ length: 0.11, from: 380, to: 130, volume: 0.7 })],
  claw: [0.26, 0.75, (s) => { [0, 0.04, 0.08].forEach((at) => s.noise({ at, length: 0.07, from: 2800, to: 1000, volume: 0.9, fade: 3 })); s.thump({ at: 0.03, length: 0.14, from: 260, to: 80, volume: 0.6 }); }],
  thud: [0.24, 0.8, (s) => s.thump({ length: 0.2, from: 320, to: 75, volume: 0.8 }).noise({ length: 0.09, from: 1200, to: 600, volume: 0.9, fade: 4 })],
  crunch: [0.5, 1, (s) => { s.thump({ length: 0.36, from: 260, to: 48 }).noise({ length: 0.24, from: 1500, to: 400, volume: 1, fade: 3.5 }); [0.03, 0.08, 0.13].forEach((at) => s.noise({ at, length: 0.035, from: 2300, volume: 0.6, fade: 3 })); }],
  blast: [0.6, 0.95, (s) => s.noise({ length: 0.55, from: 3000, to: 300, volume: 1, focus: 0.7, fade: 3.5 }).thump({ length: 0.4, from: 210, to: 48, volume: 0.7 })],
  grab: [0.24, 0.7, (s) => s.tone({ length: 0.13, from: 190, to: 420, width: 0.3, volume: 0.45, fade: 1 }).noise({ length: 0.1, from: 900, volume: 0.6, fade: 3 }).thump({ at: 0.08, length: 0.12, from: 300, to: 110, volume: 0.6 })],

  /* defending */
  clang: [0.55, 0.7, (s) => s.ring({ length: 0.52, tones: METAL, volume: 0.35, fade: 6 }).noise({ length: 0.03, from: 5000, volume: 0.5, fade: 3 }).thump({ length: 0.08, from: 260, to: 120, volume: 0.4 })],
  parry: [0.18, 0.6, (s) => s.thump({ length: 0.12, from: 360, to: 180, volume: 0.6 }).noise({ length: 0.08, from: 900, volume: 0.9, fade: 4 })],
  ward: [0.55, 0.5, (s) => s.ring({ length: 0.5, tones: [880, 1320, 1760, 2640], volume: 0.3, fade: 4, wave: 'triangle', attack: 0.01 }).noise({ length: 0.3, from: 3000, to: 6000, volume: 0.2, fade: 3 })],

  /* poison hurts too: a dull hit, and then it burns like acid */
  poison: [0.36, 0.6, (s) => {
    s.thump({ length: 0.16, from: 300, to: 80, volume: 0.7 }).noise({ length: 0.1, from: 1400, to: 500, volume: 0.9, fade: 4 });
    [4200, 3300, 3900, 2900, 3400].forEach((from, i) => s.noise({ at: 0.07 + i * 0.05, length: 0.05, from, to: from * 0.6, focus: 1.5, volume: 0.45, fade: 3 }));
  }],

  /* potions */
  drink: [0.44, 0.45, (s) => [0, 0.14, 0.28].forEach((at, i) => s.tone({ at, length: 0.1, from: 230 + i * 40, to: 430 + i * 50, wave: 'sine', attack: 0.015, fade: 1 }))],
  healing: [0.6, 0.45, (s) => s.melody('C5 E5 G5 C6 . .', { beat: 0.09, wave: 'triangle', fade: 2 })],
  rage: [0.5, 0.6, (s) => s.tone({ length: 0.45, from: 90, to: 230, wave: 'saw', volume: 0.45, vibrato: 0.04, attack: 0.05, release: 0.15 }).noise({ length: 0.45, from: 400, to: 1400, volume: 0.35, attack: 0.1, release: 0.15 })],
  stone: [0.5, 0.7, (s) => { s.noise({ length: 0.45, from: 900, to: 350, volume: 0.8, attack: 0.03, fade: 2 }); [0, 0.13, 0.24].forEach((at) => s.thump({ at, length: 0.12, from: 280, to: 120, volume: 0.5 }).noise({ at, length: 0.03, from: 2000, volume: 0.6, fade: 3 })); }],

  /* the match */
  bell: [2, 0.7, (s) => s.ring({ length: 1.95, tones: [220, 440, 528, 660, 880, 1190], volume: 0.4, fade: 5 })],
  win: [1.5, 0.55, (s) => s.melody('G4 C5 E5 G5 . E5 G5 . . . . .', { beat: 0.115, width: 0.25, volume: 0.35, fade: 1 }).melody('E4 G4 C5 E5 . C5 E5 . . . . .', { beat: 0.115, wave: 'triangle', fade: 1 })],
  lose: [1.7, 0.5, (s) => s.melody('E4 . D#4 . D4 . C#4 . . . .', { beat: 0.145, width: 0.25, volume: 0.3, vibrato: 0.012, fade: 1 }).melody('C4 . B3 . A#3 . A3 . . . .', { beat: 0.145, wave: 'triangle', fade: 1 })],
  draw: [1, 0.5, (s) => s.melody('C5 . G4 . C5 . . .', { beat: 0.115, wave: 'triangle', fade: 1.5 }).melody('E4 . E4 . E4 . . .', { beat: 0.115, width: 0.25, volume: 0.2, fade: 1.5 })],

  /* the draw before a round */
  tick: [0.04, 0.16, (s) => s.tone({ length: 0.03, from: 1250, to: 950, width: 0.25, fade: 3 })],
  reveal: [0.4, 0.4, (s) => s.melody('E5 B5 E6 . .', { beat: 0.07, wave: 'triangle', fade: 2 })],
  dud: [0.22, 0.32, (s) => s.tone({ length: 0.2, from: 420, to: 250, wave: 'triangle', fade: 2 })],

  /* planning */
  pick: [0.06, 0.3, (s) => s.tone({ length: 0.05, from: 760, to: 900, width: 0.25, fade: 2 })],
  drop: [0.07, 0.28, (s) => s.tone({ length: 0.06, from: 620, to: 430, width: 0.25, fade: 2 })],
  refuse: [0.16, 0.22, (s) => [0, 0.08].forEach((at) => s.tone({ at, length: 0.06, from: 150, width: 0.25, fade: 1 }))],
  ready: [0.26, 0.3, (s) => s.melody('A4 E5 .', { beat: 0.08, width: 0.25, fade: 2 })],
};

export const EFFECT_NAMES = Object.keys(EFFECTS);

export function renderEffect(name) {
  const [seconds, loudness, paint] = EFFECTS[name];
  const samples = new Samples(Math.round(seconds * RATE));
  paint(samples);
  return samples.scale(loudness / samples.peak()).data;
}
