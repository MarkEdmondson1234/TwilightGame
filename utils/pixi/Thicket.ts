/**
 * Thicket - The undergrowth between the trails of the forest.
 *
 * TileLayer owns this and paints plain ground underneath it. It is traced into one
 * rough shape in the same way as the mine walls (see MineWalls), with bushes
 * along its edge instead of stones. Rebuilt only for a new stretch or season.
 */
import * as PIXI from 'pixi.js';
import { TILE_SIZE } from '../../constants';
import { TileType, type MapDefinition } from '../../types';
import { Z_MINE_WALLS } from '../../zIndex';
import { traceRock } from '../mineWallOutline';
import { textureManager } from '../TextureManager';
import { thicketArt, type ThicketSeason } from '../thicketArt';
import { beyond, rockMesh, stoneMesh } from './MineWalls';

const SHADOW = { color: 0x0c1408, alpha: 0.07, widths: [84, 74, 64, 54, 44], drop: 14 };
/** Tiles of thicket past the edge of the map, which a phone's camera can see. */
const MARGIN = 10;
/** Bigger and closer together than stones, and never lying on their sides. */
const BUSHES = { smallest: 1.15, largest: 1.75, tuckedIn: 0.42, upright: true };

/**
 * Trees stand in the middle of the thicket, on tiles of their own. A tile with
 * thicket all round it is part of it whatever grows there.
 */
export function inThicket(map: MapDefinition, x: number, y: number): boolean {
  const isThicket = (tx: number, ty: number) => {
    const tile = map.grid[ty]?.[tx];
    return tile === undefined || tile === TileType.THICKET;
  };
  if (isThicket(x, y)) return true;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if ((dx !== 0 || dy !== 0) && !isThicket(x + dx, y + dy)) return false;
    }
  }
  return true;
}

export class Thicket {
  private readonly container = new PIXI.Container();
  /** Which thicket is drawn at the moment. */
  private drawn = '';
  private middle: PIXI.Mesh[] = [];
  private bushes: PIXI.Mesh | null = null;

  constructor(parent: PIXI.Container) {
    this.container.zIndex = Z_MINE_WALLS;
    parent.addChild(this.container);
  }

  render(map: MapDefinition, mapId: string, season: ThicketSeason): void {
    if (!map.grid[0]?.includes(TileType.THICKET)) return this.clear();

    const art = thicketArt(season);
    const middle = textureManager.getTexture(art.middle);
    const edge = textureManager.getTexture(art.edge);
    // Still loading, or evicted: never draw with a texture that has gone.
    this.container.visible = Boolean(middle && edge);
    if (!middle || !edge) return;

    // Nothing in the game cuts thicket down, so the map alone says what shape it is.
    const wanted = `${mapId}:${season}`;
    if (wanted !== this.drawn) {
      this.clear();
      this.build(map, middle, edge);
      this.drawn = wanted;
      return;
    }
    for (const mesh of this.middle) if (mesh.texture !== middle) mesh.texture = middle;
    if (this.bushes && this.bushes.texture !== edge) this.bushes.texture = edge;
  }

  clear(): void {
    this.drawn = '';
    this.middle = [];
    this.bushes = null;
    for (const child of this.container.removeChildren()) child.destroy();
  }

  private build(map: MapDefinition, middle: PIXI.Texture, edge: PIXI.Texture): void {
    const shapes = traceRock((x, y) => inThicket(map, x, y), map.width, map.height);
    const edges = shapes.flatMap((shape) => [shape.outline, ...shape.holes]);

    const shadow = new PIXI.Graphics();
    for (const width of SHADOW.widths) {
      for (const line of edges) {
        shadow.poly(line.flatMap(({ x, y }) => [x * TILE_SIZE, y * TILE_SIZE]));
      }
      shadow.stroke({ width, color: SHADOW.color, alpha: SHADOW.alpha, join: 'bevel' });
    }
    shadow.y = SHADOW.drop;

    middle.source.addressMode = 'repeat';
    this.middle = [beyond(map, MARGIN), ...shapes].map((shape) => rockMesh(shape, middle));
    this.bushes = stoneMesh(edges, map, edge, BUSHES);
    this.container.addChild(shadow, ...this.middle, this.bushes);
  }
}
