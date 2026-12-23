/**
 * LavaSea - The molten lava between the islands of a lava level, and its bridges.
 *
 * TileLayer owns this and paints cooled rock underneath it. The lava is traced
 * into one rough shape in the same way as the mine walls (see MineWalls), and
 * runs under the bridges. Rebuilt only for a new level or when a bridge rises.
 */
import * as PIXI from 'pixi.js';
import { TILE_SIZE } from '../../constants';
import { tileAssets } from '../../assets';
import { TileType, type MapDefinition } from '../../types';
import { Z_MINE_WALLS } from '../../zIndex';
import { textureManager } from '../TextureManager';
import { LIGHT } from '../lavaLight';
import { traceRock, type RockShape } from '../mineWallOutline';
import { rockMesh, stoneMesh } from './MineWalls';

/** Stones along the shore, warmed by the lava. */
const SHORE_TINT = 0xb98a7c;
const BRIDGE = {
  tiles: 2,
  /** Drawn a little longer than the gap, so its ends rest on the rock. */
  length: 2.7,
  width: 2.1,
  sunkTint: 0x7a3020,
  sunkAlpha: 0.6,
};

const isBridge = (tile: TileType | undefined): boolean =>
  tile === TileType.LAVA_BRIDGE || tile === TileType.LAVA_BRIDGE_SUNK;

export const isUnderLava = (tile: TileType | undefined): boolean =>
  tile === TileType.LAVA_SEA || isBridge(tile);

/** Tucked under the edge of the level's own lava, whose texture it carries on. */
const OVERLAP = 0.5;

/** More lava, all the way round the outside of the level. */
function beyond({ width, height }: MapDefinition): RockShape {
  const box = (by: number) => [
    { x: -by, y: -by },
    { x: width + by, y: -by },
    { x: width + by, y: height + by },
    { x: -by, y: height + by },
  ];
  return { outline: box(LIGHT.margin), holes: [box(-OVERLAP)] };
}

export class LavaSea {
  private readonly container = new PIXI.Container();
  private drawn = '';
  private here = false;
  private sea: PIXI.Mesh[] = [];
  private stones: PIXI.Mesh | null = null;
  private bridges: PIXI.Sprite[] = [];

  constructor(parent: PIXI.Container) {
    this.container.zIndex = Z_MINE_WALLS;
    parent.addChild(this.container);
  }

  render(map: MapDefinition, mapId: string): void {
    const tiles = map.grid.flat();
    this.here = tiles.includes(TileType.LAVA_SEA);
    if (!this.here) return this.clear();

    const sea = textureManager.getTexture(tileAssets.lava_sea_tileable);
    const stone = textureManager.getTexture(tileAssets.wall_stones);
    const bridge = textureManager.getTexture(tileAssets.lava_bridge);
    // Still loading, or evicted: never draw with a texture that has gone.
    this.container.visible = Boolean(sea && stone && bridge);
    if (!sea || !stone || !bridge) return;

    const wanted = `${mapId}:${tiles.map((tile) => (isUnderLava(tile) ? tile : '.')).join(',')}`;
    if (wanted !== this.drawn) {
      this.clear();
      this.build(map, sea, stone, bridge);
      this.drawn = wanted;
      return;
    }
    for (const mesh of this.sea) if (mesh.texture !== sea) mesh.texture = sea;
    if (this.stones && this.stones.texture !== stone) this.stones.texture = stone;
    for (const sprite of this.bridges) if (sprite.texture !== bridge) sprite.texture = bridge;
  }

  /** What lies under a tile: these levels are cooled rock where others have hot floor. */
  groundUnder(baseType: TileType): TileType {
    return this.here && baseType === TileType.LAVA_FLOOR ? TileType.LAVA_ROCK : baseType;
  }

  clear(): void {
    this.drawn = '';
    this.sea = [];
    this.stones = null;
    this.bridges = [];
    for (const child of this.container.removeChildren()) child.destroy();
  }

  private build(
    map: MapDefinition,
    seaTexture: PIXI.Texture,
    stoneTexture: PIXI.Texture,
    bridgeTexture: PIXI.Texture
  ): void {
    const at = (x: number, y: number) => map.grid[y]?.[x];
    const shapes = traceRock((x, y) => isUnderLava(at(x, y)), map.width, map.height);
    const edges = shapes.flatMap((shape) => [shape.outline, ...shape.holes]);

    seaTexture.source.addressMode = 'repeat';
    this.sea = [beyond(map), ...shapes].map((shape) => rockMesh(shape, seaTexture));
    this.stones = stoneMesh(edges, map, stoneTexture);
    this.stones.tint = SHORE_TINT;

    map.grid.forEach((row, y) =>
      row.forEach((tile, x) => {
        // Each bridge is one square of tiles, drawn from its top-left one.
        if (!isBridge(tile) || isBridge(at(x - 1, y)) || isBridge(at(x, y - 1))) return;
        const sprite = new PIXI.Sprite(bridgeTexture);
        sprite.anchor.set(0.5);
        sprite.position.set((x + BRIDGE.tiles / 2) * TILE_SIZE, (y + BRIDGE.tiles / 2) * TILE_SIZE);
        sprite.setSize(BRIDGE.length * TILE_SIZE, BRIDGE.width * TILE_SIZE);
        // Drawn running left to right; turned if it is the banks above and below it joins.
        if (at(x - 1, y) === TileType.LAVA_SEA) sprite.rotation = Math.PI / 2;
        if (tile === TileType.LAVA_BRIDGE_SUNK) {
          sprite.tint = BRIDGE.sunkTint;
          sprite.alpha = BRIDGE.sunkAlpha;
        }
        this.bridges.push(sprite);
      })
    );
    this.container.addChild(...this.sea, this.stones, ...this.bridges);
  }
}
