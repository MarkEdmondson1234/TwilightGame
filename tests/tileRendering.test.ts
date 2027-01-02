import { afterEach, expect, it, vi } from 'vitest';
import { Graphics, Sprite, Texture, TilingSprite } from 'pixi.js';
import { mapManager } from '../maps/MapManager';
import { TileType, type MapDefinition } from '../types';
import { TileLayer } from '../utils/pixi/TileLayer';
import { textureManager } from '../utils/TextureManager';
import { TimeManager } from '../utils/TimeManager';
import { getTileData } from '../utils/mapUtils';
import { spriteAnchors, visibleSpriteAnchors } from '../utils/spriteAnchors';
import { eventBus, GameEvent } from '../utils/EventBus';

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

it('toggles visibility on tile-boundary crossings without rebuilding retained unchanged tiles', () => {
  const map = load([
    TileType.MINE_FLOOR,
    TileType.PATH,
    TileType.GRASS_PLAIN,
    TileType.ROCK,
    TileType.MINE_FLOOR,
  ]);
  const layer = new TileLayer();
  vi.spyOn(textureManager, 'getTexture').mockReturnValue(Texture.WHITE);
  const clock = vi.spyOn(TimeManager, 'getCurrentTime');
  const tiles = vi.spyOn(mapManager, 'getTileAt');

  // Initial viewport [0..2]: builds coordinates 0, 1, 2 once.
  layer.renderTiles(map, map.id, { minX: 0, maxX: 2, minY: 0, maxY: 0 }, 'summer', 0, 'day');
  clock.mockClear();
  tiles.mockClear();

  // Cross one tile boundary east to [1..3]: tile 0 hides, tiles 1 & 2 stay without rebuild, only tile 3 builds.
  layer.renderTiles(map, map.id, { minX: 1, maxX: 3, minY: 0, maxY: 0 }, 'summer', 0, 'day');
  expect(tiles.mock.calls.map(([x, y]) => `${x},${y}`)).toEqual(['3,0']);
  clock.mockClear();
  tiles.mockClear();

  // Scroll back west to [0..2]: tile 3 hides and retained tile 0 re-shows with zero tile rebuilds.
  layer.renderTiles(map, map.id, { minX: 0, maxX: 2, minY: 0, maxY: 0 }, 'summer', 0, 'day');
  expect(tiles).not.toHaveBeenCalled();
  expect(clock).not.toHaveBeenCalled();

  // Repeat call with identical inputs (e.g. unrelated React effect pass) does zero tile rebuilds.
  layer.renderTiles(map, map.id, { minX: 0, maxX: 2, minY: 0, maxY: 0 }, 'summer', 0, 'day');
  expect(tiles).not.toHaveBeenCalled();
  expect(clock).not.toHaveBeenCalled();
  layer.destroy();
});

it('rebuilds only dirtied coordinates and neighbours on tile or farm plot edits', () => {
  const map = load([
    TileType.MINE_FLOOR,
    TileType.MINE_FLOOR,
    TileType.MINE_FLOOR,
    TileType.MINE_FLOOR,
    TileType.SOIL_FALLOW,
  ]);
  const layer = new TileLayer();
  vi.spyOn(textureManager, 'getTexture').mockReturnValue(Texture.WHITE);
  const tiles = vi.spyOn(mapManager, 'getTileAt');
  const fullRange = { minX: 0, maxX: 4, minY: 0, maxY: 0 };

  layer.renderTiles(map, map.id, fullRange, 'summer', 0, 'day');
  tiles.mockClear();

  // Mine / replace tile (2, 0): only (2, 0) and its cardinal neighbours (1, 0), (3, 0) re-evaluate; (0, 0) stays untouched.
  mapManager.setTile(2, 0, TileType.ORE_COAL);
  layer.renderTiles(map, map.id, fullRange, 'summer', 1, 'day');
  const touchedAfterSetTile = new Set(tiles.mock.calls.map(([x, y]) => `${x},${y}`));
  expect(touchedAfterSetTile.has('2,0')).toBe(true);
  expect(touchedAfterSetTile.has('0,0')).toBe(false);
  tiles.mockClear();

  // Farm plot change at (4, 0): rebuilds (4, 0) and neighbour (3, 0), leaving distant (0, 0) and (1, 0) untouched.
  eventBus.emit(GameEvent.FARM_PLOT_CHANGED, { position: { x: 4, y: 0 }, action: 'water' });
  layer.renderTiles(map, map.id, fullRange, 'summer', 2, 'day');
  const touchedAfterFarm = new Set(tiles.mock.calls.map(([x, y]) => `${x},${y}`));
  expect(touchedAfterFarm.has('4,0')).toBe(true);
  expect(touchedAfterFarm.has('0,0')).toBe(false);
  expect(touchedAfterFarm.has('1,0')).toBe(false);
  layer.destroy();
});

it('marks off-screen retained entries dirty across weather, season and time-of-day changes', () => {
  const map = load([TileType.PATH, TileType.MINE_FLOOR]);
  const layer = new TileLayer();
  vi.spyOn(textureManager, 'getTexture').mockReturnValue(Texture.WHITE);
  const tiles = vi.spyOn(mapManager, 'getTileAt');

  // Build tile (0, 0) in clear weather: path stepping-stone sprite is visible.
  layer.renderTiles(map, map.id, origin, 'winter', 0, 'day', 'clear');
  const pathSpriteVisible = () =>
    layer
      .getContainer()
      .children.filter((c) => c instanceof Sprite && !(c instanceof TilingSprite) && c.visible)
      .length;
  const clearSpriteCount = pathSpriteVisible();
  expect(clearSpriteCount).toBeGreaterThanOrEqual(1);

  // Scroll away to (1, 0), switch weather to snow while (0, 0) is off-screen, then scroll back to (0, 0).
  layer.renderTiles(map, map.id, { minX: 1, maxX: 1, minY: 0, maxY: 0 }, 'winter', 0, 'day', 'snow');
  tiles.mockClear();
  layer.renderTiles(map, map.id, origin, 'winter', 0, 'day', 'snow');
  // Off-screen (0, 0) was marked dirty by the weather change, so it rebuilds on re-entry and hides its path sprite.
  expect(tiles).toHaveBeenCalledWith(0, 0);
  expect(pathSpriteVisible()).toBe(clearSpriteCount - 1);

  // Scrolling away and back again while weather/season/time stay unchanged does zero rebuilds.
  layer.renderTiles(map, map.id, { minX: 1, maxX: 1, minY: 0, maxY: 0 }, 'winter', 0, 'day', 'snow');
  tiles.mockClear();
  layer.renderTiles(map, map.id, origin, 'winter', 0, 'day', 'snow');
  expect(tiles).not.toHaveBeenCalled();
  expect(pathSpriteVisible()).toBe(clearSpriteCount - 1);
  layer.destroy();
});

it('recovers from texture eviction on an off-screen retained tile when scrolling back', () => {
  const map = load([TileType.MINE_FLOOR, TileType.MINE_FLOOR]);
  const layer = new TileLayer();
  const texture = vi.spyOn(textureManager, 'getTexture').mockReturnValue(Texture.WHITE);

  // Build tile (0, 0) with opaque floor texture.
  layer.renderTiles(map, map.id, origin, 'summer', 0, 'day');
  // Scroll away to (1, 0), then evict textures while (0, 0) is off-screen.
  layer.renderTiles(map, map.id, { minX: 1, maxX: 1, minY: 0, maxY: 0 }, 'summer', 0, 'day');
  texture.mockReturnValue(undefined);

  // Scroll back to (0, 0): must replace evicted TilingSprite visibility with fallback colour Graphics.
  layer.renderTiles(map, map.id, origin, 'summer', 0, 'day');
  const visible = layer
    .getContainer()
    .children.filter(
      (child) => child.visible && (child instanceof Graphics || child instanceof TilingSprite)
    );
  expect(visible).toEqual([expect.any(Graphics)]);
  layer.destroy();
});

it('dirties only soil and plot neighbours on bulk farm updates without a tile position', () => {
  const map = load([
    TileType.MINE_FLOOR,
    TileType.MINE_FLOOR,
    TileType.MINE_FLOOR,
    TileType.SOIL_FALLOW,
  ]);
  const layer = new TileLayer();
  vi.spyOn(textureManager, 'getTexture').mockReturnValue(Texture.WHITE);
  const tiles = vi.spyOn(mapManager, 'getTileAt');
  const fullRange = { minX: 0, maxX: 3, minY: 0, maxY: 0 };

  layer.renderTiles(map, map.id, fullRange, 'summer', 0, 'day');
  tiles.mockClear();

  // Rain / cloud sync emits FARM_PLOT_CHANGED with no position: only soil (3, 0) and neighbour (2, 0) rebuild.
  eventBus.emit(GameEvent.FARM_PLOT_CHANGED, { action: 'water' });
  layer.renderTiles(map, map.id, fullRange, 'summer', 1, 'day');
  const touched = new Set(tiles.mock.calls.map(([x, y]) => `${x},${y}`));
  expect(touched.has('3,0')).toBe(true);
  expect(touched.has('0,0')).toBe(false);
  expect(touched.has('1,0')).toBe(false);
  layer.destroy();
});

