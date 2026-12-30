/** Short outlined words for the arena, such as damage numbers. */
import { Pixels } from './pixels.js';

/** Three pixels per row. Letters with an accent have extra rows on top. */
export const GLYPHS = {
  0: '111101101101111', 1: '110010010010111', 2: '111001111100111', 3: '111001011001111', 4: '101101111001001',
  5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111',
  '+': '000010111010000', '-': '000000111000000', '!': '010010010000010', ' ': '000000000000000',
  A: '010101111101101', B: '110101110101110', C: '111100100100111', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '111100101101111', H: '101101111101101', I: '111010010010111', K: '101101110101101',
  L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '111101101101111', P: '111101111100100',
  Ł: '100110100100111', Ń: '001010000110101101101101', Z: '111001010100111',
  R: '110101110101101', S: '111100111001111', T: '111010010010010', U: '101101101101111', Y: '101101111010010',
};

/** @param scale  size of one font pixel */
export function paintText(text, color, scale = 1) {
  const glyphs = [...text].map((letter) => GLYPHS[letter] || GLYPHS[' ']);
  const height = Math.max(...glyphs.map((glyph) => glyph.length / 3));
  const p = new Pixels((text.length * 4 - 1) * scale + 2, height * scale + 2);
  glyphs.forEach((glyph, index) => [...glyph].forEach((bit, i) => {
    const row = height - glyph.length / 3 + Math.floor(i / 3);
    if (bit === '1') p.rect(1 + (index * 4 + (i % 3)) * scale, 1 + row * scale, scale, scale, color);
  }));
  return p.outline('#17121f').canvas;
}
