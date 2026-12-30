/** 16x16 pictures of commands, potions and auras. */
import { Pixels } from './pixels.js';

const STEEL = ['#f4f8ff', '#b9c4d8', '#7a86a3'];
const GOLD = '#e8b13a';
const WOOD = '#8a5a33';

const arrow = (p, flip) => p.fill(1, 2, 14, 12, (x, y) => {
  const cx = flip ? 13 - x : x;
  const dy = Math.abs(y - 5.5);
  if (cx < 7) return dy < 2.5 ? '#9be15d' : null;
  return dy <= 13 - cx - 0.5 ? '#9be15d' : null;
});

const blade = (p, x, y, angle, length) => p.rotated(x, y, angle, 16, (u, v) => {
  if (u >= -3 && u < 0 && Math.abs(v) <= 1) return WOOD;
  if (u >= 0 && u < 1.6 && Math.abs(v) <= 3) return GOLD;
  if (u >= 1.6 && u < length && Math.abs(v) <= Math.min(1.5, (length - u) / 1.6)) return v < 0 ? STEEL[0] : STEEL[1];
  return null;
});

const guard = (p, x, y) => p.fill(x, y, 11, 13, (cx, cy) => {
  const dx = Math.abs(cx - 5);
  const half = cy < 7 ? 5 : 5 - (cy - 6) * 0.8;
  if (dx > half) return null;
  if (dx > half - 1.2 || cy === 0) return STEEL[1];
  return dx < 1 || cy === 5 ? GOLD : '#3f78d0';
});

const flame = (p, x, y, size) => p.fill(x - size, y - size, size * 2 + 1, size * 2 + 1, (cx, cy) => {
  const d = Math.hypot(cx - size, cy - size) / size;
  if (d > 1) return null;
  return d < 0.4 ? '#fff2a8' : d < 0.72 ? '#ffb13a' : '#f2632a';
});

const flask = (p, color, light) => p.rect(6, 1, 4, 2, WOOD).rect(6, 3, 4, 3, '#d7f3ff')
  .fill(2, 5, 12, 10, (x, y) => (Math.hypot(x - 5.5, y - 4.5) < 5.4 ? (y < 2 ? '#d7f3ff' : x < 4 && y < 6 ? light : color) : null));

/** A stone shield in front of a flask. Nothing in it is blue, or the potion would look like mana. */
const STONE_SHIELD = [
  'ooooooooooo',
  'oRRRRRRRRRo',
  'oRLLLRDDDRo',
  'oRLLLRDDDRo',
  'oRRRRRRRRRo',
  'oRLLLRDDDRo',
  'ooRLLRDDRoo',
  '.ooRLRDRoo.',
  '..ooRRRoo..',
  '...ooRoo...',
  '....ooo....',
];

const speed = (p, color) => p.rect(0, 5, 4, 1, color).rect(1, 8, 4, 1, color).rect(0, 11, 4, 1, color);

const speaker = (p) => p.fill(1, 3, 7, 10, (x, y) => (x < 3 ? y > 2 && y < 7 : Math.abs(y - 4.5) < x - 1.4) ? '#f3ecd8' : null);

/** The British flag, too small for the red diagonals to be off-centre as on the real one. */
const unionJack = (p) => p.fill(0, 2, 15, 11, (x, y) => {
  const [dx, dy] = [Math.abs(x - 7), Math.abs(y - 5)];
  if (dx < 1 || dy < 1) return '#d8203a';
  if (dx < 2 || dy < 2) return '#ffffff';
  const diagonal = Math.abs(dy - dx * (5 / 7));
  return diagonal < 0.4 ? '#d8203a' : diagonal < 1.1 ? '#ffffff' : '#1f3f94';
});

const PAINTERS = {
  forward: (p) => arrow(p, false),
  back: (p) => arrow(p, true),
  sword: (p) => blade(p, 4, 12, -45, 14),
  shield: (p) => guard(p, 3, 2),
  bash: (p) => { guard(p, 1, 2); p.rect(13, 3, 2, 2, '#ffd84a').rect(13, 7, 3, 2, '#ffd84a').rect(13, 11, 2, 2, '#ffd84a'); },
  claw: (p) => { for (let i = 0; i < 3; i += 1) p.line(3 + i * 4, 2, 5 + i * 4, 13, 2, '#b8f06a').line(4 + i * 4, 6, 5 + i * 4, 13, 1, '#5f9e2f'); },
  grab: (p) => p.rect(0, 6, 7, 4, '#7a5a3c').rect(6, 5, 5, 6, '#8fae6b').rect(10, 3, 5, 2, '#8fae6b').rect(11, 6, 5, 1, '#8fae6b').rect(11, 8, 5, 1, '#8fae6b').rect(10, 10, 5, 2, '#8fae6b'),
  staff: (p) => { p.line(3, 14, 10, 6, 2, WOOD).ellipse(11.5, 4.5, 3, 3, '#6fe3ff').rect(11, 3, 2, 2, '#ffffff'); },
  fire: (p) => { flame(p, 10, 7, 5); p.rect(0, 5, 5, 1, '#ffb13a').rect(1, 8, 4, 1, '#f2632a').rect(2, 11, 4, 1, '#ffb13a'); },
  dagger: (p) => { blade(p, 3, 8, -35, 12); blade(p, 5, 13, -20, 11); },
  dodge: (p) => p.fill(1, 2, 14, 10, (x, y) => (Math.abs(Math.hypot(x - 7, y - 8) - 6) < 1.3 && y < 9 ? '#6fe3ff' : null)).fill(0, 9, 7, 5, (x, y) => (Math.abs(x - 3) <= 4 - y ? '#6fe3ff' : null)),
  dash: (p) => { speed(p, '#6fe3ff'); blade(p, 6, 8, 0, 10); },
  axe: (p) => { p.line(3, 14, 11, 3, 2, WOOD).fill(7, 1, 9, 9, (x, y) => (x + y > 5 && x - y < 6 && Math.hypot(x - 1, y - 6) < 8 && x > 2 ? STEEL[x > 6 ? 0 : 1] : null)); },
  kick: (p) => { p.line(1, 5, 7, 8, 4, '#5f9e4a').rect(7, 6, 5, 6, WOOD).rect(11, 3, 3, 9, '#5f3b22').rect(15, 5, 1, 2, '#ffd84a').rect(15, 9, 1, 2, '#ffd84a'); },
  potion: (p) => flask(p, '#ff5a7d', '#ffc2d0'),
  healing: (p) => { flask(p, '#ff5a7d', '#ffc2d0'); p.rect(7, 8, 2, 6, '#ffffff').rect(5, 10, 6, 2, '#ffffff'); },
  rage: (p) => { flask(p, '#f2832a', '#ffd08a'); blade(p, 5, 13, -50, 8); },
  stone: (p) => { flask(p, '#8d8578', '#c9c1b2'); p.map(STONE_SHIELD, { o: '#17121f', R: '#fbf8f0', L: '#a8a196', D: '#7a7368' }, 5, 5); },
  poison: (p) => p.ellipse(7.5, 9, 5, 5, '#8fd14a').rect(7, 1, 2, 4, '#8fd14a').rect(6, 3, 4, 3, '#8fd14a').rect(5, 8, 2, 3, '#20301a').rect(9, 8, 2, 3, '#20301a').rect(7, 12, 2, 1, '#20301a'),
  fury: (p) => { blade(p, 3, 13, -45, 14); p.rect(1, 2, 2, 5, '#ff6b4a').rect(0, 3, 4, 2, '#ff6b4a'); },
  nothing: (p) => p.fill(2, 2, 12, 12, (x, y) => (Math.abs(Math.hypot(x - 5.5, y - 5.5) - 4.8) < 1 || (Math.abs(x + y - 11) < 1 && Math.hypot(x - 5.5, y - 5.5) < 5) ? '#8a7fa3' : null)),
  soundAll: (p) => speaker(p).rect(11, 2, 1, 9, '#ffd84a').rect(11, 2, 4, 2, '#ffd84a').rect(14, 2, 1, 7, '#ffd84a').ellipse(10, 11, 1, 1, '#ffd84a').ellipse(13, 9, 1, 1, '#ffd84a'),
  soundEffects: (p) => speaker(p).fill(8, 1, 7, 14, (x, y) => (Math.abs(Math.hypot(x + 2, y - 6.5) - 4) < 0.6 || Math.abs(Math.hypot(x + 2, y - 6.5) - 7) < 0.6) && Math.abs(y - 6.5) < x + 2 ? '#6fe3ff' : null),
  soundOff: (p) => speaker(p).line(10, 5, 14, 10, 2, '#ff6b5a').line(14, 5, 10, 10, 2, '#ff6b5a'),
  armor: (p) => guard(p, 3, 2),
  'flag-en': unionJack,
  'flag-pl': (p) => p.rect(0, 2, 15, 6, '#ffffff').rect(0, 8, 15, 5, '#dc143c'),
  vigor: (p) => p.fill(4, 1, 9, 14, (x, y) => (y < 7 ? (x > 5 - y * 0.8 && x < 8 - y * 0.3 + 1) : (x < 7 - (y - 7) * 0.8 && x > 2 - (y - 7) * 0.2)) || y === 6 || y === 7 ? '#ffd84a' : null),
};

const cache = new Map();

export function iconUrl(name) {
  if (!cache.has(name)) {
    const p = new Pixels(18, 18);
    const inner = new Pixels(16, 16);
    PAINTERS[name](inner);
    p.context.drawImage(inner.canvas, 1, 1);
    cache.set(name, p.outline('#17121f').canvas.toDataURL());
  }
  return cache.get(name);
}

export const ICON_NAMES = Object.keys(PAINTERS);
