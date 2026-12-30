/** A tiny pixel canvas: hard edges only, no smoothing, so everything stays pixel art. */
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

export class Pixels {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    this.context = this.canvas.getContext('2d', { willReadFrequently: true });
  }

  rect(x, y, width, height, color) {
    this.context.fillStyle = color;
    this.context.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
    return this;
  }

  dot(x, y, color) {
    return this.rect(x, y, 1, 1, color);
  }

  line(x0, y0, x1, y1, width, color) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    const offset = (width - 1) / 2;
    for (let i = 0; i <= steps; i += 1) {
      this.rect(x0 + ((x1 - x0) * i) / steps - offset, y0 + ((y1 - y0) * i) / steps - offset, width, width, color);
    }
    return this;
  }

  /** Fills every pixel of a box for which paint(x, y) returns a color. */
  fill(x, y, width, height, paint) {
    for (let row = 0; row < height; row += 1) {
      for (let column = 0; column < width; column += 1) {
        const color = paint(column, row);
        if (color) this.dot(x + column, y + row, color);
      }
    }
    return this;
  }

  ellipse(cx, cy, rx, ry, color) {
    const paint = typeof color === 'function' ? color : () => color;
    return this.fill(Math.round(cx - rx), Math.round(cy - ry), 2 * rx + 1, 2 * ry + 1, (x, y) => {
      const dx = (x - rx) / (rx + 0.3);
      const dy = (y - ry) / (ry + 0.3);
      return dx * dx + dy * dy <= 1 ? paint(dx, dy) : null;
    });
  }

  /** Draws rows of characters, each one a key of the palette. Dots and spaces stay empty. */
  map(rows, palette, x, y) {
    rows.forEach((row, dy) => [...row].forEach((key, dx) => {
      if (palette[key]) this.dot(x + dx, y + dy, palette[key]);
    }));
    return this;
  }

  /**
   * Draws a rotated shape. paint(along, across) works in the coordinates of the
   * shape, which start at x/y and point in the direction of the angle (degrees).
   */
  rotated(x, y, angle, reach, paint) {
    const cos = Math.cos((angle * Math.PI) / 180);
    const sin = Math.sin((angle * Math.PI) / 180);
    const left = Math.round(x) - reach;
    const top = Math.round(y) - reach;
    return this.fill(left, top, reach * 2 + 1, reach * 2 + 1, (column, row) => {
      const dx = column - reach;
      const dy = row - reach;
      return paint(dx * cos + dy * sin, dy * cos - dx * sin);
    });
  }

  /** Vertical gradient through a list of colors, dithered like on an old console. */
  gradient(x, y, width, height, colors) {
    return this.fill(x, y, width, height, (column, row) => {
      const position = (row / height) * (colors.length - 1);
      const index = Math.floor(position);
      const threshold = (BAYER[row % 4][column % 4] + 0.5) / 16;
      return colors[Math.min(colors.length - 1, position - index > threshold ? index + 1 : index)];
    });
  }

  /** Puts a one pixel outline around everything drawn so far. */
  outline(color) {
    const { width, height } = this;
    const { data } = this.context.getImageData(0, 0, width, height);
    const solid = (x, y) => x >= 0 && y >= 0 && x < width && y < height && data[(y * width + x) * 4 + 3] > 0;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) {
          this.dot(x, y, color);
        }
      }
    }
    return this;
  }
}

/** Small repeatable random generator for decorating backgrounds. */
export function scatter(seed) {
  let state = seed;
  return (from, to) => {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
    return from + Math.floor((state / 0x7fffffff) * (to - from + 1));
  };
}
