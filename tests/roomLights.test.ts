/** Candles that flicker: gentle enough to look at, and placed on the painting. */
/** @vitest-environment node */
import { expect, it } from 'vitest';
import sharp from 'sharp';
import { createMagicShop } from '../maps/definitions/magicShop';
import { flameLevel } from '../utils/flameLevel';

it('wavers without flashing, each candle in its own time', () => {
  const STEP = 1 / 60;
  let apart = 0;
  for (let flame = 0; flame < 12; flame++) {
    for (let t = 0; t < 30; t += STEP) {
      const level = flameLevel(t, flame);
      expect(level).toBeGreaterThanOrEqual(0);
      expect(level).toBeLessThanOrEqual(1);
      expect(Math.abs(flameLevel(t + STEP, flame) - level)).toBeLessThan(0.08);
      apart = Math.max(apart, Math.abs(level - flameLevel(t, flame + 1)));
    }
  }
  expect(apart).toBeGreaterThan(0.3);
});

it('keeps every light in the magic shop inside its painting', async () => {
  const layers = createMagicShop(1).layers!.flatMap((l) => (l.type === 'image' && l.lights ? [l] : []));
  expect(layers).toHaveLength(1);
  for (const { image, lights, artWidth } of layers) {
    const art = await sharp(image.replace('/TwilightGame', 'public')).metadata();
    expect(artWidth).toBe(art.width);
    for (const { x, y, radiusX, radiusY } of lights!) {
      expect(x - radiusX).toBeGreaterThanOrEqual(0);
      expect(y - radiusY).toBeGreaterThanOrEqual(0);
      expect(x + radiusX).toBeLessThanOrEqual(art.width!);
      expect(y + radiusY).toBeLessThanOrEqual(art.height!);
    }
  }
});
