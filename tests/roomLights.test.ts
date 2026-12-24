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

it('keeps every light in the magic shop on its painting', async () => {
  const shop = createMagicShop(1);
  const background = shop.layers!.find((l) => l.type === 'image');
  if (background?.type !== 'image') throw new Error('magic shop has no background painting');
  const art = await sharp(background.image.replace('/TwilightGame', 'public')).metadata();
  // The painting spans the map's width, so this many source pixels make one tile
  const pixelsPerTile = art.width! / shop.width;
  expect(shop.lights?.length).toBeGreaterThan(0);
  const offPainting = (shop.lights ?? []).filter(
    ({ x, y }) => x < 0 || y < 0 || x > shop.width || y > art.height! / pixelsPerTile
  );
  expect(offPainting, 'MapDefinition.lights are in tiles, not pixels — see F3 "Exact point"').toEqual([]);
});
