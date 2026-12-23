/**
 * The night covers the whole screen after a phone or tablet is turned round.
 *
 * The darkness is a picture the size of the screen. It was redrawn at the new
 * size, but the sprite went on drawing the old one, leaving a hard-edged dark rectangle with
 * bright world beside it. Nothing threw.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type * as PIXI from 'pixi.js';
import { DarknessLayer } from '../utils/pixi/DarknessLayer';
import { Season, TimeOfDay } from '../utils/TimeManager';

beforeEach(() => {
  const context = new Proxy({}, { get: () => () => ({ addColorStop: () => {} }), set: () => true });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
});
afterEach(() => vi.restoreAllMocks());

it('covers the screen again after it changes shape', () => {
  const layer = new DarknessLayer();
  const night = (width: number, height: number) =>
    layer.update('village', Season.SUMMER, TimeOfDay.NIGHT, 23, width, height, true);
  const sprite = (layer as unknown as { darknessSprite: PIXI.Sprite }).darknessSprite;

  // What is drawn, not `sprite.width`: that one was right all along.
  const edges = () => {
    const { x, y, width, height } = sprite.getBounds();
    return { right: x + width, bottom: y + height };
  };

  night(844, 390);
  expect(sprite.visible).toBe(true);
  expect(edges().right).toBeGreaterThanOrEqual(844);

  layer.resize(390, 844);
  expect(edges().bottom).toBeGreaterThanOrEqual(844);

  layer.resize(1280, 900);
  expect(edges().right).toBeGreaterThanOrEqual(1280);
  expect(edges().bottom).toBeGreaterThanOrEqual(900);
});
