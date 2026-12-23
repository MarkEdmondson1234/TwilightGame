import * as PIXI from 'pixi.js';
import { afterEach, expect, it, vi } from 'vitest';
import { PlacedItemsLayer } from '../utils/pixi/PlacedItemsLayer';
import { textureManager } from '../utils/TextureManager';
import type { PlacedItem } from '../types';

afterEach(() => vi.restoreAllMocks());

it("swaps the plain item for a wreath's own picture when that arrives late", () => {
  const texture = (label: string) => new PIXI.Texture({ source: PIXI.Texture.WHITE.source, label });
  const ready = new Map([['/plain.png', texture('plain')]]);
  vi.spyOn(textureManager, 'getTexture').mockImplementation((url) => ready.get(url));
  const layer = new PlacedItemsLayer();
  const item: PlacedItem = {
    id: 'w',
    itemId: 'decoration_wreath_fine',
    mapId: 'village',
    position: { x: 1, y: 1 },
    image: '/plain.png',
    timestamp: 1,
    permanent: true,
  };
  const drawn = (customImage?: string) => {
    layer.renderItems([{ ...item, customImage }], { minX: 0, maxX: 9, minY: 0, maxY: 9 });
    return layer.getContainer().children.map((child) => (child as PIXI.Sprite).texture.label);
  };
  expect(drawn()).toEqual(['plain']);
  // Still loading: keep the plain one up rather than nothing.
  expect(drawn('data:wreath')).toEqual(['plain']);
  ready.set('data:wreath', texture('wreath'));
  expect(drawn('data:wreath')).toEqual(['wreath']);
  layer.clear();
});
