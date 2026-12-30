/** Draws and reads QR codes. */
import encodeQR from 'qr';
import decodeQR from 'qr/decode.js';
import { t } from '../language/index.js';
import { h } from './dom.js';

/** The white frame around a code is part of the standard. */
const FRAME = 4;
/**
 * From version 7 on, a QR code says how large it is. In smaller ones, scanners have
 * to guess that, and are often wrong when the phone is tilted.
 */
const SMALLEST_VERSION = 8;

/** Rows of squares, true where they are dark. */
export function qrSquares(text) {
  for (let version = SMALLEST_VERSION; version <= 40; version += 1) {
    // Free room makes the code readable even if a part is hidden, by a reflection for example.
    for (const ecc of ['high', 'quartile', 'medium']) {
      try {
        return encodeQR(text, 'raw', { version, ecc, border: FRAME });
      } catch {
        // The text does not fit.
      }
    }
  }
  throw new Error('This text is too long for a QR code.');
}

/** A picture with one pixel for each square. The style sheet makes it large. */
export function drawQr(text) {
  const rows = qrSquares(text);
  const size = rows.length;
  const canvas = h('canvas', {
    class: 'qr', role: 'img', 'aria-label': t().friend.code, width: size, height: size,
  });
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, size, size);
  context.fillStyle = '#000';
  rows.forEach((row, y) => row.forEach((dark, x) => { if (dark) context.fillRect(x, y, 1, 1); }));
  return canvas;
}

/**
 * @param picture  { width, height, data } with 4 bytes per pixel, such as ImageData
 * @returns {string|null}  the text of the QR code in the picture, if there is one
 */
export function readQr(picture) {
  try {
    return decodeQR(picture);
  } catch {
    return null;
  }
}
