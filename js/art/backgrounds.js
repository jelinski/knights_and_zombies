/** Paints the home arena of every fighter. Fighters stand on the floor at FLOOR. */
import { Pixels, scatter } from './pixels.js';

export const VIEW = { width: 320, height: 180 };
export const FLOOR = 156;
const HORIZON = 128;
const { width: W, height: H } = VIEW;

function stars(p, count, bottom, random) {
  for (let i = 0; i < count; i += 1) p.dot(random(0, W), random(0, bottom), random(0, 3) ? '#8f8fc4' : '#ffffff');
}

/** A row of uneven ground tiles in perspective order: lighter at the back, darker in front. */
function floor(p, colors, random, speckles) {
  p.gradient(0, HORIZON, W, H - HORIZON, colors);
  for (let i = 0; i < 260; i += 1) {
    const y = random(HORIZON + 3, H - 1);
    p.rect(random(0, W), y, 1 + Math.floor((y - HORIZON) / 16), 1, speckles[random(0, speckles.length - 1)]);
  }
}

function grass(p, y, colors, random, height = 4) {
  for (let x = 0; x < W; x += 1) {
    const tall = random(0, height);
    p.rect(x, y - tall, 1, tall + 2, colors[random(0, colors.length - 1)]);
  }
}

function bricks(p, x, y, width, height, tone, random) {
  p.rect(x, y, width, height, tone.base);
  for (let row = 0; row < height; row += 5) {
    p.rect(x, y + row, width, 1, tone.dark);
    for (let column = (row / 5) % 2 ? 4 : 0; column < width; column += 9) {
      p.rect(x + column, y + row, 1, Math.min(5, height - row), tone.dark);
      if (!random(0, 5)) p.rect(x + column + 1, y + row + 1, Math.min(8, width - column - 1), Math.min(4, height - row - 1), tone.light);
    }
  }
}

function castle(p) {
  const random = scatter(11);
  p.gradient(0, 0, W, HORIZON, ['#2b2350', '#5a3a72', '#a3527c', '#e8896b', '#ffd08a']);
  p.ellipse(232, 92, 17, 17, '#fff0b8');
  // Far hills
  for (let x = 0; x < W; x += 1) {
    const top = 104 + Math.sin(x / 31) * 7 + Math.sin(x / 11) * 2;
    p.rect(x, top, 1, HORIZON - top, '#6d4470');
  }
  const wall = { base: '#5c5a7c', light: '#6d6b8e', dark: '#454364' };
  const tower = (x, top, width) => {
    bricks(p, x, top, width, HORIZON - top, wall, random);
    p.rect(x - 2, top - 5, width + 4, 5, wall.light).rect(x - 2, top, width + 4, 1, wall.dark);
    for (let i = x - 2; i < x + width + 2; i += 6) p.rect(i, top - 9, 4, 4, wall.light);
    p.rect(x, top, 2, HORIZON - top, '#3c3a58');
    p.rect(x + width / 2 - 2, top + 12, 4, 8, '#1f1b34').rect(x + width / 2 - 1, top + 13, 2, 6, '#ffcf6b');
  };
  bricks(p, 40, 84, 150, HORIZON - 84, wall, random);
  for (let i = 40; i < 190; i += 10) p.rect(i, 79, 6, 5, wall.base);
  tower(24, 48, 26);
  tower(94, 34, 34);
  tower(172, 56, 24);
  p.fill(98, 98, 26, 30, (x, y) => {
    const arch = y > 12 || (x - 12.5) ** 2 + (y - 12) ** 2 < 150;
    if (!arch) return null;
    return x % 6 === 0 || y % 7 === 0 ? '#3a2417' : '#5f3b22';
  });
  for (const [x, top, color] of [[37, 40, '#d8443c'], [111, 25, '#3f78d0'], [184, 48, '#d8443c']]) {
    p.rect(x, top - 22, 1, 22, '#2b2350');
    p.fill(x + 1, top - 21, 16, 9, (cx, cy) => (cx < 16 - Math.abs(cy - 4) * 1.4 + Math.sin(cx) ? color : null));
  }
  for (const x of [66, 156]) {
    p.rect(x, 92, 14, 24, '#a02c33').rect(x + 5, 92, 4, 24, '#e8b13a').rect(x, 99, 14, 3, '#e8b13a');
    p.fill(x, 116, 14, 5, (cx, cy) => (Math.abs(cx - 6.5) > cy + 1 ? '#a02c33' : null));
  }
  floor(p, ['#7d9150', '#5d7a3f', '#3d5a33', '#2a4129'], random, ['#4c6a38', '#8fa65c', '#35502e']);
  grass(p, HORIZON + 1, ['#7d9150', '#6b8547', '#93a862'], random);
  // Remains of a battle
  for (const [x, y, a] of [[250, 133, -80], [268, 136, -105], [16, 137, -98], [303, 132, -72]]) {
    p.rotated(x, y, a, 22, (u, v) => {
      if (u < 0 || Math.abs(v) > (u > 17 ? (22 - u) / 2 : 0.6)) return null;
      return u > 17 ? '#c9d2e4' : '#5f3b22';
    });
  }
  p.ellipse(281, 139, 7, 6, '#7a4a2b').ellipse(281, 139, 5, 4, '#a5662f').ellipse(281, 139, 1, 1, '#e8b13a');
}

function cemetery(p) {
  const random = scatter(23);
  p.gradient(0, 0, W, HORIZON, ['#0e1230', '#1a2350', '#2b3f6b', '#3f6474', '#5b8a7a']);
  stars(p, 70, 70, random);
  p.ellipse(70, 38, 20, 20, (dx, dy) => ((dx - 0.3) ** 2 + (dy + 0.2) ** 2 < 0.05 || (dx + 0.35) ** 2 + (dy - 0.35) ** 2 < 0.04 ? '#c9d3a4' : '#eef2c8'));
  for (const [x, y, w] of [[40, 48, 50], [96, 30, 44], [210, 24, 70], [268, 46, 60]]) p.rect(x, y, w, 2, '#33486f').rect(x + 6, y - 2, w - 18, 2, '#33486f').rect(x + 10, y + 2, w - 14, 1, '#33486f');
  // Chapel on a hill
  for (let x = 0; x < W; x += 1) p.rect(x, 112 - 16 * Math.exp(-(((x - 236) / 60) ** 2)), 1, 40, '#1d2f42');
  p.rect(222, 70, 30, 28, '#16202f').fill(222, 56, 30, 14, (x, y) => (Math.abs(x - 14.5) <= y ? '#16202f' : null));
  p.rect(232, 38, 10, 34, '#16202f').fill(230, 26, 14, 12, (x, y) => (Math.abs(x - 6.5) <= y / 2 ? '#16202f' : null));
  p.rect(236, 18, 2, 9, '#16202f').rect(234, 20, 6, 2, '#16202f').rect(235, 46, 4, 7, '#ffcf6b').rect(228, 80, 4, 8, '#ffcf6b').rect(242, 80, 4, 8, '#b98a3a');
  // Dead tree
  const branch = (x, y, angle, length, width) => {
    if (length < 5) return;
    const ex = x + Math.cos(angle) * length;
    const ey = y + Math.sin(angle) * length;
    p.line(x, y, ex, ey, width, '#120f1f');
    branch(ex, ey, angle - 0.45 - random(0, 3) / 10, length * 0.72, Math.max(1, width - 1.6));
    branch(ex, ey, angle + 0.4 + random(0, 3) / 10, length * 0.66, Math.max(1, width - 1.6));
  };
  branch(292, 130, -1.7, 30, 7);
  // Iron fence
  for (let x = 2; x < W; x += 9) p.rect(x, 104, 2, 24, '#101626').rect(x - 1, 102, 4, 2, '#101626').rect(x, 100, 2, 2, '#101626');
  p.rect(0, 108, W, 2, '#101626').rect(0, 121, W, 2, '#101626');
  floor(p, ['#3e5a45', '#2c4639', '#1f342e', '#142320'], random, ['#4b6b4e', '#22392f', '#5a4636']);
  grass(p, HORIZON + 1, ['#3e5a45', '#33503f', '#4b6b4e'], random);
  const grave = (x, y, w, h, cross) => {
    if (cross) {
      p.rect(x + w / 2 - 2, y - h, 5, h, '#7d889c').rect(x, y - h + 6, w, 4, '#7d889c').rect(x + w / 2 - 2, y - h, 1, h, '#a4afc0');
    } else {
      p.fill(x, y - h, w, h, (cx, cy) => {
        const r = w / 2;
        if (cy < r && (cx + 0.5 - r) ** 2 + (cy - r) ** 2 > r * r) return null;
        return cx < 2 ? '#a4afc0' : cx > w - 3 ? '#566178' : '#7d889c';
      });
      p.rect(x + 4, y - h + 9, w - 8, 1, '#4a5468').rect(x + 5, y - h + 12, w - 10, 1, '#4a5468');
    }
    p.ellipse(x + w / 2, y, w / 2 + 3, 2, '#2c4639');
  };
  grave(18, 137, 15, 24); grave(52, 133, 13, 22, true); grave(112, 134, 15, 21); grave(168, 137, 14, 26, true); grave(206, 133, 14, 20); grave(262, 138, 16, 24);
}

function library(p) {
  const random = scatter(37);
  p.rect(0, 0, W, HORIZON, '#2a1a2e');
  const books = ['#a83a3a', '#3f6fae', '#3d7a4e', '#c9963a', '#7a3fb5', '#b5673a', '#4a4a78', '#8a2f55'];
  const shelf = (x, width) => {
    p.rect(x, 6, width, HORIZON - 6, '#4a2c1c').rect(x, 6, width, 3, '#7a4a2b').rect(x, 6, 3, HORIZON - 6, '#6b4027').rect(x + width - 3, 6, 3, HORIZON - 6, '#38200f');
    for (let y = 12; y < HORIZON - 8; y += 19) {
      p.rect(x + 3, y, width - 6, 15, '#21120d');
      for (let cx = x + 4; cx < x + width - 6;) {
        const w = random(2, 4);
        const h = random(9, 14);
        if (random(0, 11)) {
          const color = books[random(0, books.length - 1)];
          p.rect(cx, y + 15 - h, w, h, color).rect(cx, y + 17 - h, w, 1, '#e8d9a0');
          if (w > 2) p.rect(cx + w - 1, y + 15 - h, 1, h, '#0004');
        }
        cx += w;
      }
      p.rect(x + 3, y + 15, width - 6, 4, '#7a4a2b').rect(x + 3, y + 18, width - 6, 1, '#38200f');
    }
  };
  shelf(0, 62); shelf(66, 58); shelf(196, 58); shelf(258, 62);
  // Tall window with the moon
  p.fill(130, 10, 60, 104, (x, y) => {
    const inside = y > 30 || (x - 29.5) ** 2 + (y - 30) ** 2 < 900;
    if (!inside) return '#3a2438';
    const glass = y > 32 || (x - 29.5) ** 2 + (y - 30) ** 2 < 690;
    if (!glass || x < 4 || x > 55 || y > 99) return '#8a6a4a';
    if (x === 29 || x === 30 || y % 24 === 8) return '#8a6a4a';
    return (x - 40) ** 2 + (y - 34) ** 2 < 80 ? '#fff6d0' : ['#223a78', '#2d4c92', '#3b62a8'][(Math.floor(y / 34)) % 3];
  });
  p.rect(126, 114, 68, 4, '#7a4a2b');
  // Moonlight falls on the wall and the floor
  floor(p, ['#7a4a2b', '#643a22', '#4a2a1a', '#331c12'], random, ['#8a5a33', '#54301d']);
  for (let y = HORIZON; y < H; y += 7) p.rect(0, y, W, 1, '#3d2214');
  for (let y = HORIZON, i = 0; y < H; y += 7, i += 1) for (let x = (i % 2) * 24; x < W; x += 48) p.rect(x, y, 1, 7, '#3d2214');
  p.fill(48, 138, 224, 34, (x, y) => {
    if (x < y * 0.3 || x > 223 - (33 - y) * 0.3) return null;
    if (y < 2 || y > 31 || x < 4 + y * 0.3 || x > 219 - (33 - y) * 0.3) return '#d9a62e';
    if (y < 5 || y > 28) return '#6e1f33';
    return (x + y * 2) % 22 < 2 && y > 8 && y < 26 ? '#b34a58' : '#8f2c40';
  });
  for (const x of [63, 193, 255]) {
    p.rect(x - 1, 62, 5, 2, '#e8b13a').rect(x, 54, 3, 8, '#f3ead0').rect(x, 50, 3, 4, '#ffcf6b').rect(x + 1, 48, 1, 3, '#fff6d0');
  }
  // A pile of books and a globe
  for (let i = 0; i < 5; i += 1) p.rect(20 + (i % 2) * 2, 132 - i * 4, 22 - i, 4, books[i]).rect(20 + (i % 2) * 2, 134 - i * 4, 22 - i, 1, '#e8d9a0');
  p.rect(288, 122, 4, 12, '#7a4a2b').rect(282, 133, 16, 3, '#7a4a2b').ellipse(290, 113, 10, 10, (dx, dy) => (Math.sin(dx * 5) + Math.cos(dy * 6) > 0.4 ? '#5fa35a' : '#3f78b5'));
}

function forest(p) {
  const random = scatter(51);
  p.gradient(0, 0, W, HORIZON, ['#1c4a4a', '#2f7263', '#5fa37a', '#a8d08d', '#e3efad']);
  const trunk = (x, width, tone, light) => {
    p.rect(x, 0, width, HORIZON + 4, tone).rect(x, 0, Math.max(1, width / 4), HORIZON + 4, light);
    p.fill(x - 4, HORIZON - 4, width + 8, 10, (cx, cy) => (cx > 5 - cy && cx < width + 2 + cy ? tone : null));
  };
  for (let i = 0; i < 12; i += 1) trunk(i * 28 + random(-6, 6), random(4, 7), '#5c9a7c', '#6bab88');
  for (let i = 0; i < 8; i += 1) trunk(i * 44 + random(-8, 8), random(8, 11), '#35705c', '#418069');
  // Light shafts
  p.fill(0, 0, W, HORIZON, (x, y) => ((x + y * 0.6) % 97 < 15 && (x + y) % 2 === 0 ? '#e9f5b866' : null));
  for (const [x, w] of [[14, 18], [276, 22], [206, 14], [96, 13]]) {
    trunk(x, w, '#4a3226', '#6d4b35');
    for (let y = 6; y < HORIZON; y += random(7, 13)) p.rect(x + random(4, w - 5), y, 2, random(3, 6), '#33211a');
  }
  p.ellipse(285, 74, 4, 6, '#20140f').rect(283, 72, 2, 2, '#ffd84a').rect(287, 72, 2, 2, '#ffd84a');
  const leaves = (cx, cy, r, colors) => {
    for (let i = 0; i < r * 5; i += 1) {
      const angle = random(0, 628) / 100;
      const far = Math.sqrt(random(0, 100) / 100) * r;
      p.ellipse(cx + Math.cos(angle) * far * 1.7, cy + Math.sin(angle) * far * 0.8, random(2, 4), random(1, 3), colors[random(0, colors.length - 1)]);
    }
  };
  for (const [x, y, r] of [[20, 4, 26], [92, -2, 22], [160, -6, 20], [214, 0, 22], [290, 4, 28]]) leaves(x, y, r, ['#1f5138', '#2d6b42', '#3f8a4c', '#5ea955']);
  floor(p, ['#6f9a4c', '#4f7d3f', '#355c34', '#22412b'], random, ['#86ad58', '#3f6b38', '#8a6a3a', '#b9823a']);
  grass(p, HORIZON + 2, ['#6f9a4c', '#5b8a44', '#8cb35c'], random, 6);
  for (const [x, y, s] of [[60, 134, 3], [68, 137, 2], [170, 132, 2], [250, 136, 3], [258, 134, 2]]) {
    p.rect(x - 1, y - s, 2, s + 2, '#f3ead0').ellipse(x - 0.5, y - s - 1, s + 1, s - 1, '#d8443c').dot(x - 2, y - s - 1, '#ffffff').dot(x + 1, y - s - 2, '#ffffff');
  }
  leaves(130, 129, 6, ['#2d6b42', '#3f8a4c', '#5ea955']);
  leaves(312, 131, 8, ['#2d6b42', '#3f8a4c', '#5ea955']);
}

function camp(p) {
  const random = scatter(67);
  p.gradient(0, 0, W, HORIZON, ['#2a0f1e', '#5c1a26', '#a5352a', '#e06a30', '#f7b04a']);
  for (const [base, height, color, step] of [[112, 46, '#6e2230', 47], [120, 30, '#4a1a28', 31]]) {
    for (let x = 0; x < W; x += 1) {
      const peak = Math.abs(((x + step * 0.3) % step) / step - 0.5) * 2;
      const top = base - height * (1 - peak) * (0.6 + 0.4 * Math.sin(x / step));
      p.rect(x, top, 1, HORIZON - top, color);
    }
  }
  // Sharp palisade
  for (let x = -2; x < W; x += 9) {
    const top = 92 + random(-4, 4);
    p.rect(x, top, 8, HORIZON - top, '#4a2c1c').rect(x, top, 2, HORIZON - top, '#6b4027').rect(x + 7, top, 1, HORIZON - top, '#2b170e');
    p.fill(x, top - 7, 8, 7, (cx, cy) => (Math.abs(cx - 3.5) <= cy / 1.8 ? '#8a5a33' : null));
  }
  p.rect(0, 104, W, 3, '#8a5a33').rect(0, 118, W, 3, '#8a5a33');
  const tent = (x, y, w, h, cloth, dark) => {
    p.fill(x, y - h, w, h, (cx, cy) => {
      const half = (cy / h) ** 1.3 * (w / 2);
      const d = cx - w / 2;
      if (Math.abs(d) > half) return null;
      if (Math.abs(d) < half * 0.28 && cy > h * 0.4) return '#1c0d12';
      return (Math.floor((d / (half + 1)) * 5) % 2 === 0) ? cloth : dark;
    });
    p.line(x + w / 2 - 4, y - h - 7, x + w / 2 + 1, y - h + 4, 2, '#3a2114').line(x + w / 2 + 5, y - h - 7, x + w / 2, y - h + 4, 2, '#3a2114');
  };
  tent(6, 134, 72, 58, '#a5662f', '#7d4a24');
  tent(238, 134, 78, 64, '#8f3a2c', '#6b2822');
  const skull = (x, y) => p.rect(x - 4, y - 4, 9, 6, '#eee4c8').rect(x - 2, y + 2, 5, 3, '#eee4c8').rect(x - 3, y - 2, 2, 3, '#20121a').rect(x + 2, y - 2, 2, 3, '#20121a').rect(x - 1, y + 3, 1, 2, '#20121a').rect(x + 1, y + 3, 1, 2, '#20121a');
  skull(42, 94); skull(277, 88);
  for (const x of [106, 208]) {
    p.rect(x, 62, 3, 72, '#3a2114').rect(x - 9, 68, 21, 26, '#a02c33').rect(x - 9, 68, 21, 2, '#e8b13a');
    p.fill(x - 9, 94, 21, 6, (cx, cy) => ((cx % 7) > cy ? '#a02c33' : null));
    skull(x + 1, 80);
    skull(x + 1, 60);
  }
  floor(p, ['#8a5236', '#6e3d2b', '#4e2a22', '#331a19'], random, ['#a5663f', '#5c3226', '#3f2220']);
  // Campfire
  for (const [a, b] of [[146, 172], [172, 146]]) p.line(a, 134, b, 129, 4, '#3a2114');
  p.fill(148, 104, 23, 27, (x, y) => {
    const half = Math.sin((y / 27) * 2.6) * 10 * (0.75 + 0.25 * Math.sin(x * 1.7 + y));
    const d = Math.abs(x - 11);
    if (d > half) return null;
    return d < half * 0.35 && y > 12 ? '#fff2a8' : d < half * 0.7 ? '#ffb13a' : '#f2632a';
  });
}

const PAINTERS = { knight: castle, zombie: cemetery, mage: library, thief: forest, orc: camp };

export function paintBackground(id) {
  const p = new Pixels(W, H);
  PAINTERS[id](p);
  return p.canvas;
}
