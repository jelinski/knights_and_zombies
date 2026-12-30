/** Light around a fighter: rings of pixels that get weaker further out. */
const RINGS = [0.95, 0.7, 0.45, 0.22];

/**
 * Paints the glow for a whole sheet of animation frames.
 * It is white, so that the arena can tint it in the color of any aura.
 */
export function glowSheet(sheet, frameWidth) {
  const { width, height } = sheet;
  const pixels = sheet.getContext('2d').getImageData(0, 0, width, height).data;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  const image = context.createImageData(width, height);

  /** 1 is the fighter, 2 the ring around it, and so on. 0 is empty. */
  const level = new Uint8Array(width * height);
  for (let i = 0; i < level.length; i += 1) if (pixels[i * 4 + 3] > 0) level[i] = 1;
  RINGS.forEach((strength, ring) => {
    const inner = ring + 1;
    for (let i = 0; i < level.length; i += 1) {
      if (level[i]) continue;
      // Light must not shine into the next frame of the sheet.
      const column = (i % width) % frameWidth;
      const lit = (column > 0 && level[i - 1] === inner) || (column < frameWidth - 1 && level[i + 1] === inner)
        || level[i - width] === inner || level[i + width] === inner;
      if (!lit) continue;
      level[i] = inner + 1;
      image.data.set([255, 255, 255, strength * 255], i * 4);
    }
  });
  context.putImageData(image, 0, 0);
  return canvas;
}
