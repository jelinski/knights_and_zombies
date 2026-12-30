/**
 * Paints every animation frame of every fighter. All fighters share one simple
 * skeleton (feet, hip, chest, two hands); a pose moves its joints and each
 * fighter decides what the body parts and weapons look like.
 * Everybody is drawn facing right.
 */
import { Pixels } from './pixels.js';

export const FRAME = { width: 112, height: 88, x: 44, y: 82 };
const OUTLINE = '#17121f';

/* ------------------------------------------------------------------ poses */

const STAND = {
  x: 0, y: 0, lean: 1, footF: [7, 0], footB: [-6, 0], handF: [9, 9], handB: [8, 8], weapon: -55, head: [0, 0], guard: false,
};
const pose = (changes) => ({ ...STAND, ...changes });

const WALK = [
  { footF: [9, 0], footB: [-8, 0], y: 1 },
  { footF: [3, 0], footB: [-2, -3], y: 0 },
  { footF: [-6, 0], footB: [8, 0], y: 1 },
  { footF: [-1, -3], footB: [3, 0], y: 0 },
];

/** Frames per second and poses of each animation. Fighters override what they do differently. */
const SHARED = {
  idle: { fps: 5, loop: true, frames: [{}, { y: 1, handF: [9, 10] }, { y: 1, handF: [9, 10] }, {}] },
  walk: { fps: 10, loop: true, frames: WALK },
  hurt: { fps: 8, frames: [
    { lean: -5, x: -3, head: [-2, 0], footF: [9, 0], handF: [5, 2], handB: [2, 2], weapon: -110 },
    { lean: -3, x: -2, head: [-1, 0], footF: [8, 0], handF: [7, 5], handB: [4, 5], weapon: -90 },
  ] },
  potion: { fps: 5, frames: [
    { handF: [8, 2], weapon: 60, bottle: true },
    { handF: [6, -7], lean: -2, head: [-1, 0], weapon: 60, bottle: true },
    { handF: [6, -7], lean: -3, head: [-2, 0], weapon: 60, bottle: true },
  ] },
  win: { fps: 4, loop: true, frames: [
    { handF: [6, -13], handB: [-5, -11], weapon: -80 },
    { y: 1, handF: [6, -11], handB: [-5, -9], weapon: -75 },
  ] },
};

/* ---------------------------------------------------------------- weapons */

const STEEL = { light: '#f4f8ff', base: '#b9c4d8', dark: '#7a86a3' };
const GOLD = '#e8b13a';
const WOOD = { base: '#8a5a33', dark: '#5f3b22' };

function sword(p, x, y, angle) {
  p.rotated(x, y, angle, 27, (u, v) => {
    if (u >= -4 && u < 1 && Math.abs(v) <= 1) return WOOD.base;
    if (u >= 1 && u < 3 && Math.abs(v) <= 4) return GOLD;
    if (u >= 3 && u < 26) {
      const half = u > 22 ? (26 - u) / 2 : 2;
      if (Math.abs(v) <= half) return v < -0.5 ? STEEL.light : v > 1 ? STEEL.dark : STEEL.base;
    }
    return null;
  });
}

function dagger(p, x, y, angle) {
  p.rotated(x, y, angle, 15, (u, v) => {
    if (u >= -3 && u < 1 && Math.abs(v) <= 1) return '#3a2b45';
    if (u >= 1 && u < 2.4 && Math.abs(v) <= 2.5) return GOLD;
    if (u >= 2.4 && u < 14 && Math.abs(v) <= (u > 9 ? (14 - u) / 3.4 : 1.5)) return v < 0 ? STEEL.light : STEEL.base;
    return null;
  });
}

function axe(p, x, y, angle) {
  p.rotated(x, y, angle, 34, (u, v) => {
    if (u >= 17 && u <= 31) {
      const mid = (u - 24) / 7;
      const depth = 11 - 5 * (1 - mid * mid) * 0.2 - 3 * (1 - Math.abs(mid));
      if (v >= 1 && v <= depth + 3 && Math.abs(u - 24) <= 3.4 + v * 0.42) {
        if (v > depth + 1) return STEEL.light;
        return v > 5 ? STEEL.base : STEEL.dark;
      }
      if (v <= -1 && v >= -5 && Math.abs(u - 24) <= 3 + v * 0.4) return STEEL.dark;
    }
    if (u >= -8 && u <= 32 && Math.abs(v) <= 1.3) return v < 0 ? WOOD.base : WOOD.dark;
    return null;
  });
}

function staff(p, x, y, angle, glow) {
  p.rotated(x, y, angle, 30, (u, v) => {
    const du = u - 24;
    const ball = du * du + v * v;
    if (ball <= 14) return ball <= 3 ? '#ffffff' : glow ? '#ffb347' : '#6fe3ff';
    if (ball <= 34 && du < 2 && Math.abs(v) > 1.5) return GOLD;
    if (u >= -16 && u <= 21 && Math.abs(v) <= 1.2) return v < 0 ? WOOD.base : WOOD.dark;
    return null;
  });
}

function shield(p, x, y) {
  p.fill(Math.round(x) - 6, Math.round(y) - 10, 13, 21, (cx, cy) => {
    const dx = Math.abs(cx - 6);
    const half = cy < 12 ? 6 : 6 - (cy - 11) * 0.7;
    if (dx > half) return null;
    if (dx > half - 1.4 || cy === 0) return STEEL.base;
    if (dx < 1 || cy === 7 || cy === 8) return GOLD;
    return cx < 6 ? '#3f78d0' : '#2c569c';
  });
}

function bottle(p, x, y) {
  p.rect(x - 1, y - 6, 3, 2, WOOD.base).rect(x - 1, y - 4, 3, 2, '#d7f3ff').rect(x - 3, y - 2, 7, 6, '#ff5a7d')
    .rect(x - 3, y - 2, 7, 1, '#d7f3ff').rect(x - 2, y, 1, 2, '#ffc2d0');
}

/* ------------------------------------------------------------------ heads */

const HEADS = {
  knight: [
    '...rrrrr........',
    '.rrrrrrrrr......',
    'rrRRRrrrrr......',
    'rR..RllssssS....',
    'rR..llssssssS...',
    'R..llssssssssS..',
    '...llsssssssssS.',
    '...lssssgggggggg',
    '...lssssgkkkkkkk',
    '...lssssgggggggg',
    '...lsssssgSkSkSk',
    '...lssssssSkSkSk',
    '...Slsssssssssss',
    '....SSsssssssSS.',
    '.....SSSSSSSS...',
  ],
  zombie: [
    '.....h...h......',
    '...h.h..hh.h....',
    '...hhghhhghh....',
    '..gGggggggggg...',
    '.gGgggggggggggg.',
    '.ggggggwwwggwwwg',
    '.ggDDgwwwwwwwwww',
    '.ggDDgwwkkwgwkkw',
    '.gggggwwkkwgwwww',
    '.gggggDwwwDggwwg',
    '.ggpggggggggnggg',
    '..gppgDDDDDDDDg.',
    '..ggggDtkktktkg.',
    '...DgggkkkkkkD..',
    '....DDggtgtgg...',
    '......DDDDDD....',
  ],
  mage: [
    '....uu............',
    '...uUUu...........',
    '..uU.uuu..........',
    '.....uuuu.........',
    '.....uUuuu........',
    '....uuUuuuu.......',
    '....uUUuuuuu......',
    '...ooooyyoooo.....',
    'uuuuuuuuuuuuuuuuu.',
    '.UUUUUUUUUUUUUUUU.',
    '...wwfffffffff....',
    '...wffffbbffbb....',
    '...wfffffkfffk....',
    '...wwfffffffFff...',
    '...wwwwwwwwwwwf...',
    '....wwwwwwwwwww...',
    '....WwwwwwwwwwW...',
    '.....WwwwwwwwW....',
    '......WwwwwwW.....',
    '.......WwwwW......',
    '........WWW.......',
  ],
  thief: [
    '.....cccccc.....',
    '...ccCCcccccc...',
    '..cCCccccccccc..',
    '..cCcccccccccccc',
    '.cCcccchhhhhhcc.',
    '.cCccchhhhffffc.',
    '.cCcchhhffffffff',
    '.cCcchhfwkkffwkf',
    '.cCcchhfwkkffwkf',
    '.cccchhfffffffff',
    '..ccchrrrrrrrrrr',
    '..ccrrrrrrrrrrr.',
    '...crRRrrrrrrr..',
    '....cRRRRRRRR...',
  ],
  orc: [
    '......kkk.........',
    '.....kkkk.........',
    '......kk..........',
    '....gggggggg......',
    '...gGGggggggggg...',
    '..gGGggggggggggg..',
    '..gGgggDDDDgDDDDg.',
    '.gggggggrykgrykgg.',
    'Dggggggggggggggggg',
    'DDggggggggggDDggg.',
    '.Dgoggggggggkgkggg',
    '..gogggwDDDDDDDwD.',
    '..gggggwwkkkkkwwg.',
    '..DggggwgkkkkkwgD.',
    '...DDggggggggggD..',
    '.....DDDDDDDDD....',
  ],
};

/* --------------------------------------------------------------- fighters */

function limb(p, from, to, width, tone, bend) {
  const joint = [(from[0] + to[0]) / 2 + bend[0], (from[1] + to[1]) / 2 + bend[1]];
  for (const [a, b] of [[from, joint], [joint, to]]) p.line(a[0], a[1], b[0], b[1], width, tone.dark);
  for (const [a, b] of [[from, joint], [joint, to]]) p.line(a[0], a[1] - 0.6, b[0], b[1] - 0.6, width - 1, tone.base);
  if (tone.light) for (const [a, b] of [[from, joint], [joint, to]]) p.line(a[0] - 1, a[1] - 1, b[0] - 1, b[1] - 1, 1, tone.light);
}

/** A torso as a stack of rows between chest and hip, wide at the shoulders. */
function torso(p, chest, hip, top, bottom, tone, detail) {
  const height = hip[1] - chest[1];
  for (let row = 0; row <= height; row += 1) {
    const t = row / height;
    const half = Math.round(top + (bottom - top) * t);
    const cx = Math.round(chest[0] + (hip[0] - chest[0]) * t);
    const y = Math.round(chest[1] + row);
    p.rect(cx - half, y, half * 2 + 1, 1, tone.base);
    p.rect(cx - half, y, Math.max(1, Math.round(half / 2.5)), 1, tone.dark);
    p.rect(cx + half - 1, y, 1, 1, tone.light || tone.base);
    if (detail) detail(cx, y, row, half, height);
  }
}

const LOOKS = {
  knight: {
    leg: 15, torso: 15, headAt: [-7, -14], shoulder: 5,
    palettes: [
      { cloth: '#3f78d0', clothDark: '#2c569c', plume: '#e0483e', plumeDark: '#a02c33' },
      { cloth: '#c9483f', clothDark: '#8f2c33', plume: '#f0c040', plumeDark: '#b98420' },
    ],
    head: (c) => ({ r: c.plume, R: c.plumeDark, l: '#f4f8ff', s: '#b9c4d8', S: '#7a86a3', k: '#1d1a2b', g: GOLD }),
    animations: {
      attack: { fps: 11, frames: [
        { lean: -2, handF: [-4, -9], weapon: -150, footF: [8, 0] },
        { lean: -1, handF: [2, -13], weapon: -100, footF: [9, 0] },
        { x: 5, lean: 5, handF: [17, 3], weapon: 5, footF: [13, 0], footB: [-9, 0] },
        { x: 5, lean: 5, handF: [15, 10], weapon: 35, footF: [13, 0], footB: [-9, 0] },
      ] },
      block: { fps: 8, frames: [{ y: 2, lean: 0, handB: [15, 4], handF: [0, 9], weapon: -120, footF: [9, 0], footB: [-8, 0], guard: true }] },
      special: { fps: 11, frames: [
        { lean: -3, handB: [6, 4], handF: [-3, 8], weapon: -130, guard: true },
        { x: 6, lean: 6, handB: [22, 3], handF: [-2, 8], weapon: -130, footF: [14, 0], footB: [-9, 0], guard: true },
        { x: 8, lean: 7, handB: [24, 3], handF: [-2, 8], weapon: -130, footF: [15, 0], footB: [-9, 0], guard: true },
      ] },
    },
    draw(p, j, c, frame) {
      const plate = STEEL;
      const cloth = { base: c.cloth, dark: c.clothDark };
      limb(p, j.shoulderB, j.handB, 5, plate, [-1, 2]);
      if (!frame.guard) shield(p, j.handB[0] + 3, j.handB[1]);
      limb(p, j.hipB, j.footB, 6, { base: plate.dark, dark: '#59627c' }, [1, 0]);
      p.rect(j.footB[0] - 3, j.footB[1] - 2, 9, 3, plate.dark);
      limb(p, j.hipF, j.footF, 6, plate, [2, 0]);
      p.rect(j.footF[0] - 3, j.footF[1] - 2, 10, 3, plate.base);
      torso(p, j.chest, [j.hip[0], j.hip[1] + 3], 8, 6, cloth, (cx, y, row, half, height) => {
        if (row < 5) p.rect(cx - half, y, half * 2 + 1, 1, row === 0 ? plate.light : plate.base).rect(cx - half, y, 3, 1, plate.dark);
        if (row === height - 4) p.rect(cx - half, y, half * 2 + 1, 2, '#6b4226').rect(cx + 1, y, 3, 2, GOLD);
      });
      p.rect(j.chest[0] + 1, j.chest[1] + 7, 2, 5, GOLD).rect(j.chest[0] - 1, j.chest[1] + 8, 6, 2, GOLD);
      this.paintHead(p, j, c);
      if (frame.guard) shield(p, j.handB[0] + 3, j.handB[1]);
      if (!frame.bottle) sword(p, j.handF[0], j.handF[1], frame.weapon);
      limb(p, j.shoulderF, j.handF, 5, plate, [-2, 2]);
      p.ellipse(j.shoulderF[0], j.shoulderF[1], 4, 3, (dx, dy) => (dy < -0.3 ? plate.light : plate.base));
    },
  },

  zombie: {
    leg: 14, torso: 15, headAt: [-6, -15], shoulder: 5,
    palettes: [
      { coat: '#7a5a3c', coatDark: '#523a29', coatLight: '#94714e', tie: '#c23b3b' },
      { coat: '#4c5a7d', coatDark: '#323c58', coatLight: '#66769c', tie: '#d9a62e' },
    ],
    head: () => ({ g: '#8fae6b', G: '#b4cf8c', D: '#5f7d4b', h: '#3b3226', w: '#f5f3df', k: '#20182a', t: '#f5f3df', n: '#4b6340', p: '#c46a7c' }),
    animations: {
      idle: { fps: 3, loop: true, frames: [
        { lean: 3, handF: [13, 3], handB: [15, 1], head: [1, 0] },
        { lean: 4, y: 1, handF: [13, 4], handB: [15, 3], head: [2, 1] },
        { lean: 4, y: 1, handF: [14, 5], handB: [15, 4], head: [2, 1] },
        { lean: 3, handF: [13, 4], handB: [15, 2], head: [1, 0] },
      ] },
      walk: { fps: 7, loop: true, frames: WALK.map((step, i) => ({ ...step, lean: 4, handF: [14, 3 + (i % 2)], handB: [16, 1 + (i % 2)], head: [2, i % 2] })) },
      attack: { fps: 11, frames: [
        { lean: -1, handF: [2, -13], handB: [4, -12] },
        { x: 4, lean: 5, handF: [18, -4], handB: [19, -6], footF: [12, 0], footB: [-8, 0] },
        { x: 6, lean: 8, handF: [19, 8], handB: [21, 5], footF: [14, 0], footB: [-8, 0], slash: true },
        { x: 6, lean: 8, handF: [16, 13], handB: [18, 11], footF: [14, 0], footB: [-8, 0] },
      ] },
      block: { fps: 8, frames: [{ y: 2, lean: -2, handF: [11, -6], handB: [12, -9], footF: [9, 0], footB: [-8, 0], cross: true }] },
      special: { fps: 9, frames: [
        { lean: 0, handF: [6, 2], handB: [7, 0] },
        { x: 6, lean: 9, handF: [27, 1], handB: [30, -2], footF: [15, 0], footB: [-10, 0] },
        { x: 4, lean: 7, handF: [24, 2], handB: [27, 0], footF: [13, 0], footB: [-9, 0] },
        { x: 0, lean: 2, handF: [13, 5], handB: [15, 3], footF: [9, 0] },
      ] },
    },
    draw(p, j, c, frame) {
      const coat = { base: c.coat, dark: c.coatDark, light: c.coatLight };
      const skin = { base: '#8fae6b', dark: '#5f7d4b' };
      const arm = (shoulder, hand, sleeve) => {
        limb(p, shoulder, hand, 4, skin, [0, 2]);
        const elbow = [(shoulder[0] * 2 + hand[0]) / 3, (shoulder[1] * 2 + hand[1]) / 3 + 1];
        limb(p, shoulder, elbow, 5, sleeve, [0, 0]);
        p.rect(hand[0], hand[1] - 2, 3, 4, skin.base);
        for (let i = 0; i < 3; i += 1) p.rect(hand[0] + 3, hand[1] - 2 + i * 2, 2, 1, '#e9ecc6');
      };
      arm(j.shoulderB, j.handB, { base: c.coatDark, dark: c.coatDark });
      limb(p, j.hipB, j.footB, 5, { base: '#39455c', dark: '#283043' }, [1, 0]);
      p.rect(j.footB[0] - 2, j.footB[1] - 2, 8, 3, '#40302a');
      limb(p, j.hipF, j.footF, 5, { base: '#4d5d7a', dark: '#39455c' }, [2, 0]);
      p.rect(j.footF[0] - 2, j.footF[1] - 1, 8, 2, skin.base).rect(j.footF[0] + 4, j.footF[1] - 1, 2, 1, skin.dark);
      torso(p, j.chest, [j.hip[0], j.hip[1] + 2], 7, 6, coat, (cx, y, row, half, height) => {
        if (row < 9) p.rect(cx + 1, y, Math.max(1, 5 - Math.floor(row / 2)), 1, '#e7e2cd');
        if (row > height - 2 && row % 2 === 0) p.rect(cx - half + 2, y, 3, 1, c.coatDark);
      });
      p.rect(j.chest[0] + 3, j.chest[1] + 1, 2, 7, c.tie).rect(j.chest[0] + 2, j.chest[1] + 7, 4, 3, c.tie);
      p.rect(j.chest[0] - 4, j.chest[1] + 9, 3, 3, coat.light);
      this.paintHead(p, j, c);
      arm(j.shoulderF, j.handF, coat);
      if (frame.slash) {
        for (let i = 0; i < 3; i += 1) p.line(j.handF[0] + 1 + i * 4, j.handF[1] - 17, j.handF[0] + 7 + i * 4, j.handF[1] - 1, 1, '#d8ff8a');
      }
    },
  },

  mage: {
    leg: 14, torso: 14, headAt: [-9, -18], shoulder: 4,
    palettes: [
      { robe: '#7a3fb5', robeDark: '#532a80', robeLight: '#9c62d6' },
      { robe: '#2f8f86', robeDark: '#1f625f', robeLight: '#4db8a9' },
    ],
    head: (c) => ({ u: c.robe, U: c.robeDark, o: '#f0d27a', y: '#fff2a8', w: '#eef0f7', W: '#b9bfd2', f: '#f2c49b', F: '#d99a78', b: '#eef0f7', k: '#20182a' }),
    animations: {
      idle: { fps: 4, loop: true, frames: [
        { handF: [11, 5], weapon: -88 }, { y: 1, handF: [11, 5], weapon: -88 },
        { y: 1, handF: [11, 6], weapon: -86 }, { handF: [11, 6], weapon: -86 },
      ] },
      walk: { fps: 9, loop: true, frames: WALK.map((step) => ({ ...step, handF: [11, 5], weapon: -84 })) },
      attack: { fps: 11, frames: [
        { lean: -2, handF: [1, -3], weapon: -130 },
        { lean: 1, handF: [8, -7], weapon: -70, footF: [10, 0] },
        { x: 5, lean: 5, handF: [15, 5], weapon: 0, footF: [12, 0], footB: [-8, 0] },
        { x: 5, lean: 5, handF: [14, 9], weapon: 22, footF: [12, 0], footB: [-8, 0] },
      ] },
      block: { fps: 8, frames: [{ lean: -1, handF: [12, 4], handB: [14, -3], weapon: -90, ward: true }, { lean: -1, y: 1, handF: [12, 4], handB: [14, -3], weapon: -90, ward: true }] },
      special: { fps: 9, frames: [
        { lean: -3, handF: [3, -6], handB: [5, 2], weapon: -110, glow: true },
        { lean: -3, handF: [4, -8], handB: [7, 0], weapon: -100, glow: true },
        { x: 3, lean: 4, handF: [15, -2], handB: [12, 2], weapon: -25, footF: [11, 0], glow: true },
        { x: 3, lean: 4, handF: [15, 0], handB: [12, 3], weapon: -18, footF: [11, 0] },
      ] },
      potion: { fps: 5, frames: SHARED.potion.frames },
    },
    draw(p, j, c, frame) {
      const robe = { base: c.robe, dark: c.robeDark, light: c.robeLight };
      const hand = (at) => p.rect(at[0] - 1, at[1] - 2, 4, 4, '#f2c49b');
      limb(p, j.shoulderB, j.handB, 6, { base: c.robeDark, dark: c.robeDark }, [0, 3]);
      hand(j.handB);
      p.rect(j.footB[0] - 2, j.footB[1] - 2, 8, 3, '#5a3520').rect(j.footF[0] - 2, j.footF[1] - 2, 9, 3, '#7a4a2b');
      // The robe reaches down to the shoes and swings with the feet.
      const hem = [(j.footF[0] + j.footB[0]) / 2, j.ground - 2];
      const spread = Math.max(9, Math.abs(j.footF[0] - j.footB[0]) / 2 + 4);
      torso(p, j.chest, hem, 6, spread, robe, (cx, y, row, half, height) => {
        if (row > height - 3) p.rect(cx - half, y, half * 2 + 1, 1, '#f0d27a');
        if (row === 13 || row === 14) p.rect(cx - half, y, half * 2 + 1, 1, '#f0d27a');
        if (row > 15 && row <= height - 3 && row % 2) p.rect(cx + 2, y, 1, 1, c.robeDark);
      });
      p.rect(j.chest[0] - 2, j.chest[1] + 20, 1, 1, '#fff2a8').rect(j.chest[0] + 5, j.chest[1] + 18, 1, 1, '#fff2a8');
      this.paintHead(p, j, c);
      if (!frame.bottle) staff(p, j.handF[0], j.handF[1], frame.weapon, frame.glow);
      limb(p, j.shoulderF, j.handF, 6, robe, [-1, 3]);
      hand(j.handF);
      if (frame.ward) {
        p.fill(Math.round(j.chest[0]) + 13, Math.round(j.chest[1]) - 20, 13, 54, (x, y) => {
          const dy = (y - 27) / 27;
          const edge = 12 * Math.sqrt(Math.max(0, 1 - dy * dy));
          if (x > edge) return null;
          if (x > edge - 2) return '#c7f4ff';
          return (x + y) % 3 === 0 ? '#6fd6ff' : null;
        });
      }
    },
  },

  thief: {
    leg: 15, torso: 13, headAt: [-7, -13], shoulder: 4,
    palettes: [
      { hood: '#3d7a4e', hoodDark: '#28543a', hoodLight: '#5ba268', scarf: '#d8443c', scarfDark: '#96292f' },
      { hood: '#8a3a5c', hoodDark: '#5d253f', hoodLight: '#b2587d', scarf: '#e0a83a', scarfDark: '#a87422' },
    ],
    head: (c) => ({ c: c.hood, C: c.hoodLight, h: '#8a3b22', f: '#f4c8a0', w: '#ffffff', k: '#20182a', r: c.scarf, R: c.scarfDark }),
    animations: {
      idle: { fps: 6, loop: true, frames: [
        { y: 2, lean: 3, handF: [9, 7], handB: [12, 3], weapon: -20, weaponB: -40, footF: [9, 0], footB: [-8, 0] },
        { y: 3, lean: 3, handF: [9, 7], handB: [12, 3], weapon: -20, weaponB: -40, footF: [9, 0], footB: [-8, 0] },
        { y: 3, lean: 3, handF: [9, 8], handB: [12, 4], weapon: -15, weaponB: -35, footF: [9, 0], footB: [-8, 0] },
        { y: 2, lean: 3, handF: [9, 8], handB: [12, 4], weapon: -15, weaponB: -35, footF: [9, 0], footB: [-8, 0] },
      ] },
      walk: { fps: 13, loop: true, frames: WALK.map((step) => ({ ...step, lean: 6, handF: [-3, 9], handB: [4, 9], weapon: 160, weaponB: 150 })) },
      attack: { fps: 14, frames: [
        { y: 2, lean: 2, handF: [-2, 5], handB: [14, 1], weapon: -160, weaponB: 0 },
        { x: 5, y: 1, lean: 5, handF: [4, 6], handB: [19, 2], weapon: -170, weaponB: 0, footF: [12, 0], footB: [-8, 0] },
        { x: 7, y: 1, lean: 7, handF: [21, 4], handB: [6, 6], weapon: 0, weaponB: 30, footF: [14, 0], footB: [-9, 0] },
        { x: 7, y: 1, lean: 7, handF: [18, 7], handB: [8, 6], weapon: 20, weaponB: 30, footF: [14, 0], footB: [-9, 0] },
      ] },
      dodge: { fps: 9, frames: [
        { y: 6, lean: -1, handF: [6, 6], handB: [8, 4], weapon: -30, weaponB: -50, footF: [8, 0], footB: [-6, 0] },
        { y: -6, lean: -6, handF: [9, -6], handB: [7, -9], weapon: -60, weaponB: -80, footF: [11, -9], footB: [3, -7] },
        { y: 4, lean: 3, handF: [9, 8], handB: [12, 5], weapon: -15, weaponB: -35, footF: [10, 0], footB: [-8, 0] },
      ] },
      special: { fps: 12, frames: [
        { y: 5, lean: 6, handF: [-4, 5], handB: [-1, 4], weapon: 170, weaponB: 160, footF: [10, 0], footB: [-10, 0] },
        { x: 4, y: 3, lean: 10, handF: [-5, 6], handB: [-2, 5], weapon: 175, weaponB: 170, footF: [15, -2], footB: [-14, -3] },
        { x: 8, y: 4, lean: 9, handF: [21, 3], handB: [22, 0], weapon: 0, weaponB: -5, footF: [16, 0], footB: [-12, 0] },
        { x: 8, y: 4, lean: 9, handF: [21, 3], handB: [22, 0], weapon: 0, weaponB: -5, footF: [16, 0], footB: [-12, 0] },
      ] },
    },
    draw(p, j, c, frame) {
      const leather = { base: '#5b4636', dark: '#3d2e27', light: '#7a6048' };
      const cloth = { base: c.hood, dark: c.hoodDark, light: c.hoodLight };
      // Scarf tails flutter behind her.
      p.line(j.chest[0] - 4, j.chest[1] - 1, j.chest[0] - 13, j.chest[1] + 3 + (frame.y || 0), 3, c.scarfDark);
      p.line(j.chest[0] - 4, j.chest[1] - 2, j.chest[0] - 15, j.chest[1] - 1 + (frame.y || 0), 2, c.scarf);
      if (!frame.bottle) dagger(p, j.handB[0], j.handB[1], frame.weaponB ?? frame.weapon);
      limb(p, j.shoulderB, j.handB, 3, { base: c.hoodDark, dark: c.hoodDark }, [0, 2]);
      p.rect(j.handB[0] - 1, j.handB[1] - 1, 3, 3, leather.base);
      limb(p, j.hipB, j.footB, 4, { base: leather.dark, dark: '#2b211d' }, [2, -1]);
      p.rect(j.footB[0] - 2, j.footB[1] - 2, 7, 3, '#2b211d');
      limb(p, j.hipF, j.footF, 4, leather, [3, -1]);
      p.rect(j.footF[0] - 2, j.footF[1] - 3, 7, 4, leather.dark);
      torso(p, j.chest, [j.hip[0], j.hip[1] + 2], 5, 5, cloth, (cx, y, row, half, height) => {
        if (row === height - 5) p.rect(cx - half, y, half * 2 + 1, 2, leather.dark).rect(cx + 1, y, 2, 2, GOLD);
        if (row > height - 3) p.rect(cx - half - 1, y, half * 2 + 3, 1, c.hoodDark);
      });
      p.line(j.chest[0] - 4, j.chest[1] + 1, j.chest[0] + 4, j.chest[1] + 8, 2, leather.base);
      this.paintHead(p, j, c);
      if (!frame.bottle) dagger(p, j.handF[0], j.handF[1], frame.weapon);
      limb(p, j.shoulderF, j.handF, 4, cloth, [-1, 2]);
      p.rect(j.handF[0] - 1, j.handF[1] - 1, 3, 3, leather.light);
      // A long braid falls out of the hood, over her shoulder.
      const braid = [j.chest[0] - 5, j.chest[1] - 2];
      p.line(braid[0], braid[1], braid[0] - 3, braid[1] + 13, 4, '#8a3b22').line(braid[0] - 1, braid[1], braid[0] - 4, braid[1] + 12, 1, '#d07a48');
      p.rect(braid[0] - 5, braid[1] + 13, 4, 2, c.scarf).rect(braid[0] - 5, braid[1] + 15, 3, 2, '#8a3b22');
    },
  },

  orc: {
    leg: 14, torso: 19, headAt: [-5, -13], shoulder: 9,
    palettes: [
      { fur: '#8a5a33', furDark: '#5f3b22', strap: '#c23b3b' },
      { fur: '#555b70', furDark: '#393d50', strap: '#d9a62e' },
    ],
    head: () => ({ g: '#5f9e4a', G: '#8cc665', D: '#3c6e35', k: '#20182a', r: '#8c1f1f', y: '#ffd84a', w: '#fff7e0', o: '#e8b13a' }),
    animations: {
      idle: { fps: 3, loop: true, frames: [
        { lean: 3, handF: [10, 14], weapon: -68, footF: [9, 0], footB: [-9, 0], handB: [9, 14] },
        { y: 1, lean: 3, handF: [10, 14], weapon: -68, footF: [9, 0], footB: [-9, 0], handB: [9, 14] },
        { y: 1, lean: 3, handF: [10, 15], weapon: -66, footF: [9, 0], footB: [-9, 0], handB: [9, 15] },
        { lean: 3, handF: [10, 15], weapon: -66, footF: [9, 0], footB: [-9, 0], handB: [9, 15] },
      ] },
      walk: { fps: 7, loop: true, frames: WALK.map((step) => ({ ...step, lean: 4, handF: [10, 14], handB: [9, 14], weapon: -62 })) },
      windup: { fps: 5, frames: [
        { lean: 0, handF: [3, 2], handB: [6, 0], weapon: -110, footF: [9, 0], footB: [-9, 0] },
        { lean: -4, x: -2, handF: [-4, -13], handB: [0, -14], weapon: -135, footF: [10, 0], footB: [-9, 0], sparkle: true },
      ] },
      attack: { fps: 11, frames: [
        { lean: -4, x: -2, handF: [-2, -15], handB: [2, -16], weapon: -125, footF: [10, 0], footB: [-9, 0] },
        { x: 4, lean: 4, handF: [13, -9], handB: [15, -10], weapon: -45, footF: [14, 0], footB: [-10, 0] },
        { x: 8, y: 2, lean: 10, handF: [17, 8], handB: [19, 6], weapon: 6, footF: [16, 0], footB: [-10, 0] },
        { x: 8, y: 3, lean: 10, handF: [16, 10], handB: [18, 8], weapon: 10, footF: [16, 0], footB: [-10, 0] },
      ] },
      special: { fps: 10, frames: [
        { lean: -3, handF: [6, 12], weapon: -90, footF: [4, -8], footB: [-5, 0] },
        { x: 2, lean: -6, handF: [2, 11], weapon: -100, footF: [29, -14], footB: [-4, 0] },
        { x: 2, lean: -6, handF: [2, 11], weapon: -100, footF: [27, -13], footB: [-4, 0] },
        { lean: 1, handF: [8, 13], weapon: -75, footF: [10, 0], footB: [-8, 0] },
      ] },
      win: { fps: 4, loop: true, frames: [
        { handF: [7, -8], handB: [6, 13], weapon: -90, footF: [9, 0], footB: [-9, 0] },
        { y: 1, handF: [7, -5], handB: [6, 13], weapon: -84, footF: [9, 0], footB: [-9, 0] },
      ] },
    },
    draw(p, j, c, frame) {
      const skin = { base: '#5f9e4a', dark: '#3c6e35', light: '#8cc665' };
      const fur = { base: c.fur, dark: c.furDark };
      limb(p, j.shoulderB, j.handB, 7, { base: skin.dark, dark: '#2c5429' }, [-1, 2]);
      limb(p, j.hipB, j.footB, 7, { base: skin.dark, dark: '#2c5429' }, [1, 0]);
      p.rect(j.footB[0] - 4, j.footB[1] - 3, 11, 4, c.furDark);
      limb(p, j.hipF, j.footF, 7, skin, [2, -1]);
      p.rect(j.footF[0] - 4, j.footF[1] - 3, 12, 4, c.fur).rect(j.footF[0] - 4, j.footF[1] - 5, 9, 2, c.furDark);
      torso(p, j.chest, [j.hip[0], j.hip[1] + 4], 12, 9, skin, (cx, y, row, half, height) => {
        if (row > height - 8) {
          p.rect(cx - half - 1, y, half * 2 + 3, 1, row === height - 7 ? c.strap : c.fur);
          if (row > height - 4) p.rect(cx - half - 1 + (row % 2), y, 2, 1, c.furDark).rect(cx + 2, y, 3, 1, c.furDark);
        }
        if (row === 9) p.rect(cx + 1, y, 7, 1, skin.dark);
      });
      p.line(j.chest[0] - 9, j.chest[1] + 1, j.hip[0] + 7, j.hip[1] - 4, 3, c.strap);
      p.rect(j.chest[0] - 2, j.chest[1] + 7, 4, 4, STEEL.base).rect(j.chest[0] - 2, j.chest[1] + 7, 4, 1, STEEL.light);
      this.paintHead(p, j, c);
      if (!frame.bottle) axe(p, j.handF[0], j.handF[1], frame.weapon);
      limb(p, j.shoulderF, j.handF, 8, skin, [-3, 2]);
      p.rect(j.handF[0] - 3, j.handF[1] - 3, 6, 6, skin.base).rect(j.handF[0] - 5, j.handF[1] - 4, 2, 6, c.strap);
      p.ellipse(j.shoulderF[0], j.shoulderF[1] - 1, 7, 5, (dx, dy) => (dy > 0.3 ? fur.dark : fur.base));
      for (let i = -1; i <= 1; i += 1) p.rect(j.shoulderF[0] + i * 4, j.shoulderF[1] - 8, 2, 4, '#fff7e0');
    },
  },
};

for (const [id, look] of Object.entries(LOOKS)) {
  look.paintHead = (p, j, colors) => p.map(HEADS[id], look.head(colors), Math.round(j.head[0]), Math.round(j.head[1]));
}

/** Turns a pose into joint positions inside a frame. */
function joints(look, frame, left) {
  const hip = [left + FRAME.x + frame.x, FRAME.y - look.leg + frame.y];
  const chest = [hip[0] + frame.lean, hip[1] - look.torso];
  const foot = ([dx, dy]) => [left + FRAME.x + dx, FRAME.y + dy];
  const at = (from, [dx, dy]) => [from[0] + dx, from[1] + dy];
  const shoulderF = [chest[0] - look.shoulder + 2, chest[1] + 3];
  const shoulderB = [chest[0] + look.shoulder - 1, chest[1] + 3];
  return {
    ground: FRAME.y,
    hip,
    chest,
    shoulderF,
    shoulderB,
    hipF: [hip[0] - 2, hip[1] + 1],
    hipB: [hip[0] + 2, hip[1] + 1],
    footF: foot(frame.footF),
    footB: foot(frame.footB),
    handF: at(shoulderF, frame.handF),
    handB: at(shoulderB, frame.handB),
    head: [chest[0] + look.headAt[0] + frame.head[0], chest[1] + look.headAt[1] + frame.head[1]],
  };
}

function animationsOf(id) {
  return { ...SHARED, ...LOOKS[id].animations };
}

const cache = new Map();

/**
 * All frames of a fighter in one row.
 * @param variant  0 or 1; the second one has other colors for when both players pick the same fighter
 * @returns {{canvas, animations}} animations maps a name to { first, count, fps, loop }
 */
export function fighterSheet(id, variant = 0) {
  const key = `${id}-${variant}`;
  if (!cache.has(key)) {
    const look = LOOKS[id];
    const animations = {};
    const frames = [];
    for (const [name, { fps, loop = false, frames: poses }] of Object.entries(animationsOf(id))) {
      animations[name] = { first: frames.length, count: poses.length, fps, loop };
      frames.push(...poses.map(pose));
    }
    const sheet = new Pixels(frames.length * FRAME.width, FRAME.height);
    frames.forEach((frame, index) => {
      const cell = new Pixels(FRAME.width, FRAME.height);
      const j = joints(look, frame, 0);
      look.draw(cell, j, look.palettes[variant], frame);
      if (frame.bottle) bottle(cell, Math.round(j.handF[0]) + 2, Math.round(j.handF[1]));
      if (frame.sparkle) cell.rect(j.handF[0] - 20, j.handF[1] - 18, 5, 1, '#ffffff').rect(j.handF[0] - 18, j.handF[1] - 20, 1, 5, '#ffffff');
      cell.outline(OUTLINE);
      sheet.context.drawImage(cell.canvas, index * FRAME.width, 0);
    });
    cache.set(key, { canvas: sheet.canvas, animations });
  }
  return cache.get(key);
}

/** An endlessly animated DOM picture of a fighter for the menus. */
export function fighterPortrait(id, { variant = 0, animation = 'idle', flip = false } = {}) {
  const { canvas, animations } = fighterSheet(id, variant);
  const { first, count, fps } = animations[animation];
  const strip = new Pixels(count * FRAME.width, FRAME.height);
  strip.context.drawImage(canvas, -first * FRAME.width, 0);
  const element = document.createElement('div');
  element.className = 'portrait';
  element.setAttribute('role', 'img');
  element.setAttribute('aria-label', id);
  element.style.backgroundImage = `url(${strip.canvas.toDataURL()})`;
  element.style.setProperty('--frames', count);
  element.style.setProperty('--duration', `${count / fps}s`);
  if (flip) element.classList.add('flip');
  return element;
}
