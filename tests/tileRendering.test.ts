import { afterEach, expect, it, vi } from 'vitest';
import { Graphics, Sprite, Texture, TilingSprite } from 'pixi.js';
import { mapManager } from '../maps/MapManager';
import { TileType, type MapDefinition } from '../types';
import { TileLayer } from '../utils/pixi/TileLayer';
import { textureManager } from '../utils/TextureManager';
import { TimeManager } from '../utils/TimeManager';
import { getTileData } from '../utils/mapUtils';
import { spriteAnchors, visibleSpriteAnchors } from '../utils/spriteAnchors';

afterEach(() => vi.restoreAllMocks());

const origin = { minX: 0, maxX: 0, minY: 0, maxY: 0 };
function load(row: TileType[]): MapDefinition {
  const map: MapDefinition = {
    id: 'tile_checks',
    name: 'Tile checks',
    width: row.length,
    height: 1,
    grid: [row],
    colorScheme: 'lava',
    isRandom: false,
    spawnPoint: { x: 0, y: 0 },
    transitions: [],
  };
  mapManager.registerMap(map);
  return mapManager.loadMap(map.id);
}

it('shares sparse anchor rows until a tile changes or the map is replaced', () => {
  const map = load([TileType.MINE_FLOOR, TileType.WELL, TileType.MINE_FLOOR]);
  const index = spriteAnchors(map);
  expect(index.rows[0].map((a) => a.x)).toEqual([1]);
  expect(spriteAnchors(map)).toBe(index);
  mapManager.setTile(1, 0, TileType.MINE_FLOOR);
  mapManager.setTile(2, 0, TileType.OAK_TREE);
  expect(spriteAnchors(map).rows[0].map((a) => a.x)).toEqual([2]);
  expect(spriteAnchors(load([TileType.MINE_FLOOR])).rows[0]).toEqual([]);
});

it('includes the same tufts as the ground pass and keeps nearby off-screen anchors', () => {
  const row = Array<TileType>(60).fill(TileType.MINE_FLOOR);
  row[0] = TileType.GRASS;
  row[1] = TileType.OAK_TREE;
  row[59] = TileType.WELL;
  const map = load(row);
  expect(getTileData(0, 0)?.type).toBe(TileType.TUFT);
  const anchors = [...visibleSpriteAnchors(map, origin)];
  expect(anchors.map(({ metadata }) => metadata.tileType)).toEqual([
    TileType.TUFT,
    TileType.OAK_TREE,
  ]);
});

it('keeps the ground colour until opaque artwork loads and restores it after eviction', () => {
  const map = load([TileType.MINE_FLOOR]);
  const layer = new TileLayer();
  const texture = vi.spyOn(textureManager, 'getTexture').mockReturnValue(undefined);
  const render = () => layer.renderTiles(map, map.id, origin, 'summer', -1, 'day');
  const visible = () =>
    layer
      .getContainer()
      .children.filter(
        (child) => child.visible && (child instanceof Graphics || child instanceof TilingSprite)
      );
  render();
  expect(visible()).toEqual([expect.any(Graphics)]);
  texture.mockReturnValue(Texture.WHITE);
  render();
  expect(visible()).toEqual([expect.any(TilingSprite)]);
  texture.mockReturnValue(undefined);
  render();
  expect(visible()).toEqual([expect.any(Graphics)]);
  layer.destroy();
});

it('reads time once and shares neighbouring soil lookups in a pass', () => {
  const map = load([TileType.SOIL_FALLOW, TileType.SOIL_FALLOW]);
  const layer = new TileLayer();
  vi.spyOn(textureManager, 'getTexture').mockReturnValue(Texture.WHITE);
  const clock = vi.spyOn(TimeManager, 'getCurrentTime');
  const tiles = vi.spyOn(mapManager, 'getTileAt');
  layer.renderTiles(map, map.id, { ...origin, maxX: 1 }, 'summer', -1, 'day');
  expect(clock).toHaveBeenCalledTimes(1);
  expect(tiles.mock.calls.filter(([x, y]) => x === 1 && y === 0)).toHaveLength(1);
  expect(layer.getContainer().children.some((c) => c instanceof Graphics && c.visible)).toBe(true);
  layer.destroy();
});

it('culls soil, fence tops and visible bases by their tile even when drawn elsewhere', () => {
  const layer = new TileLayer();
  const sprites = ['_soil', '_fence_top', '_base_visible'].map((suffix) => {
    const sprite = new Sprite();
    layer['trackSprite']('1,0' + suffix, sprite, 1, 0);
    return sprite;
  });
  layer['cullSprites'](origin);
  expect(sprites.every((s) => !s.visible)).toBe(true);
  layer['cullSprites']({ ...origin, maxX: 1 });
  expect(sprites.every((s) => s.visible)).toBe(true);
  sprites[0].visible = false;
  layer['cullSprites']({ ...origin, maxX: 1 });
  expect(sprites[0].visible).toBe(false);
  layer.destroy();
});

it('drops the old base layer when mining exposes the opaque floor', () => {
  const map = load([TileType.ORE_COAL, TileType.MINE_FLOOR]);
  const layer = new TileLayer();
  vi.spyOn(textureManager, 'getTexture').mockReturnValue(Texture.WHITE);
  const render = () => layer.renderTiles(map, map.id, origin, 'summer', -1, 'day');
  render();
  expect(layer.getSpriteCount().visible).toBeGreaterThan(1);
  mapManager.setTile(0, 0, TileType.MINE_FLOOR);
  render();
  expect(layer.getSpriteCount().visible).toBe(1);
  layer.renderTiles(map, map.id, { ...origin, minX: 1, maxX: 1 }, 'summer', -1, 'day');
  render();
  expect(layer.getSpriteCount().visible).toBe(1);
  layer.destroy();
});
