/**
 * MineWalls - The rock between the tunnels of a mine, drawn as one rough shape.
 *
 * TileLayer owns this and paints mine floor underneath it. The shape is rebuilt
 * only when the rock changes (a new level, or a cracked wall broken through).
 */
import * as PIXI from 'pixi.js';
import { TILE_SIZE } from '../../constants';
import { tileAssets } from '../../assets';
import { TileType, type MapDefinition, type Position } from '../../types';
import { Z_MINE_WALLS } from '../../zIndex';
import { textureManager } from '../TextureManager';
import { POINTS_PER_TILE, rockHash, traceRock, type RockShape } from '../mineWallOutline';

/** The rock picture covers this many tiles before it repeats. */
const TEXTURE_TILES = 4;
/** Soft shadow the rock throws on the floor: a few wide, faint lines. */
const SHADOW = { color: 0x07060c, alpha: 0.24, widths: [64, 50, 36], drop: 6 };
/** Loose stones along the edges, from a 3x3 sheet. Sizes in tiles. */
const STONES = { sheet: 3, perTile: 2, lean: 0.35 };
interface StoneStyle {
  smallest: number;
  largest: number;
  /** How far in from the edge their middles are. */
  tuckedIn: number;
  /** Stand up, whichever way the edge runs. For plants. */
  upright?: boolean;
}
const LOOSE_STONES: StoneStyle = { smallest: 0.5, largest: 0.95, tuckedIn: 0.2 };

export function isMineRock(tile: TileType | undefined): boolean {
  return tile === TileType.MINE_WALL || tile === TileType.CRACKED_WALL;
}

export class MineWalls {
  private readonly container = new PIXI.Container();
  /** Which rock is drawn at the moment. */
  private drawn = '';
  private rock: PIXI.Mesh[] = [];
  private stones: PIXI.Mesh | null = null;
  private cracks: PIXI.Sprite[] = [];

  constructor(parent: PIXI.Container) {
    this.container.zIndex = Z_MINE_WALLS;
    parent.addChild(this.container);
  }

  render(map: MapDefinition, mapId: string): void {
    const tiles: string[] = [];
    let anyRock = false;
    for (const row of map.grid) {
      for (const tile of row) {
        if (!isMineRock(tile)) tiles.push('.');
        else {
          anyRock = true;
          tiles.push(tile === TileType.CRACKED_WALL ? 'c' : '#');
        }
      }
    }
    if (!anyRock) return this.clear();

    const rockTexture = textureManager.getTexture(tileAssets.mine_wall);
    const crackTexture = textureManager.getTexture(tileAssets.cracked_wall);
    const stoneTexture = textureManager.getTexture(tileAssets.wall_stones);
    // Still loading, or evicted: never draw with a texture that has gone.
    this.container.visible = Boolean(rockTexture && crackTexture && stoneTexture);
    if (!rockTexture || !crackTexture || !stoneTexture) return;

    const wanted = `${mapId}:${tiles.join('')}`;
    if (wanted !== this.drawn) {
      this.clear();
      this.build(map, rockTexture, crackTexture, stoneTexture);
      this.drawn = wanted;
      return;
    }
    for (const mesh of this.rock) if (mesh.texture !== rockTexture) mesh.texture = rockTexture;
    if (this.stones && this.stones.texture !== stoneTexture) this.stones.texture = stoneTexture;
    for (const crack of this.cracks) {
      if (crack.texture !== crackTexture) crack.texture = crackTexture;
    }
  }

  clear(): void {
    this.drawn = '';
    this.rock = [];
    this.stones = null;
    this.cracks = [];
    for (const child of this.container.removeChildren()) child.destroy();
  }

  private build(
    map: MapDefinition,
    rockTexture: PIXI.Texture,
    crackTexture: PIXI.Texture,
    stoneTexture: PIXI.Texture
  ): void {
    const shapes = traceRock((x, y) => isMineRock(map.grid[y]?.[x]), map.width, map.height);
    const edges = shapes.flatMap((shape) => [shape.outline, ...shape.holes]);

    const shadow = new PIXI.Graphics();
    for (const width of SHADOW.widths) {
      for (const edge of edges) shadow.poly(toPixels(edge));
      shadow.stroke({ width, color: SHADOW.color, alpha: SHADOW.alpha, join: 'round' });
    }
    shadow.y = SHADOW.drop;

    rockTexture.source.addressMode = 'repeat';
    this.rock = shapes.map((shape) => rockMesh(shape, rockTexture));

    this.stones = stoneMesh(edges, map, stoneTexture);

    map.grid.forEach((row, y) =>
      row.forEach((tile, x) => {
        if (tile !== TileType.CRACKED_WALL) return;
        const crack = new PIXI.Sprite(crackTexture);
        crack.position.set(x * TILE_SIZE, y * TILE_SIZE);
        crack.setSize(TILE_SIZE);
        this.cracks.push(crack);
      })
    );
    this.container.addChild(shadow, ...this.rock, this.stones, ...this.cracks);
  }
}

function toPixels(points: Position[]): number[] {
  return points.flatMap(({ x, y }) => [x * TILE_SIZE, y * TILE_SIZE]);
}

/**
 * Every loose stone on the level as one mesh, so hundreds cost one draw call.
 * Each is chosen by where it lies, so breaking a wall leaves the rest alone.
 */
export function stoneMesh(
  edges: Position[][],
  { width, height }: MapDefinition,
  texture: PIXI.Texture,
  style: StoneStyle = LOOSE_STONES
): PIXI.Mesh {
  const step = POINTS_PER_TILE / STONES.perTile;
  const stones = edges.flatMap((edge) =>
    edge.flatMap((p, i) => {
      if (i % step !== 0) return [];
      // The far side of the outside wall, which nobody should see.
      if (p.x < -0.5 || p.y < -0.5 || p.x > width + 0.5 || p.y > height + 0.5) return [];
      const before = edge[(i + edge.length - 1) % edge.length];
      const after = edge[(i + 1) % edge.length];
      const along = Math.atan2(after.y - before.y, after.x - before.x);
      const chance = (salt: number) =>
        rockHash(Math.round(p.x * 64), Math.round(p.y * 64), salt) / 2 + 0.5;
      const size = style.smallest + (style.largest - style.smallest) * chance(21);
      return {
        // The rock is always on the right of the way its edge runs.
        x: p.x - Math.sin(along) * style.tuckedIn,
        y: p.y + Math.cos(along) * style.tuckedIn,
        half: size / 2,
        angle:
          (chance(22) * 2 - 1) * STONES.lean +
          (style.upright ? 0 : along + (chance(23) < 0.5 ? Math.PI : 0)),
        picture: Math.min(Math.floor(chance(24) * STONES.sheet ** 2), STONES.sheet ** 2 - 1),
      };
    })
  );
  // Nearer stones overlap the ones behind them.
  stones.sort((a, b) => a.y - b.y);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  stones.forEach(({ x, y, half, angle, picture }, i) => {
    const column = picture % STONES.sheet;
    const row = Math.floor(picture / STONES.sheet);
    const cos = Math.cos(angle) * half;
    const sin = Math.sin(angle) * half;
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      const dx = u * 2 - 1;
      const dy = v * 2 - 1;
      positions.push((x + dx * cos - dy * sin) * TILE_SIZE, (y + dx * sin + dy * cos) * TILE_SIZE);
      uvs.push((column + u) / STONES.sheet, (row + v) / STONES.sheet);
    }
    const first = i * 4;
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  });
  return new PIXI.Mesh({
    geometry: new PIXI.MeshGeometry({
      positions: new Float32Array(positions),
      uvs: new Float32Array(uvs),
      indices: new Uint32Array(indices),
    }),
    texture,
  });
}

export function rockMesh({ outline, holes }: RockShape, texture: PIXI.Texture): PIXI.Mesh {
  const points = [outline, ...holes].flat();
  const holeStarts: number[] = [];
  let count = outline.length;
  for (const hole of holes) {
    holeStarts.push(count);
    count += hole.length;
  }
  const positions = new Float32Array(toPixels(points));
  const uvs = new Float32Array(
    points.flatMap(({ x, y }) => [x / TEXTURE_TILES, y / TEXTURE_TILES])
  );
  const indices = new Uint32Array(PIXI.earcut(positions, holeStarts, 2));
  return new PIXI.Mesh({ geometry: new PIXI.MeshGeometry({ positions, uvs, indices }), texture });
}

/** Tucked under the edge of the map's own shape, whose texture it carries on. */
const OVERLAP = 0.5;

/** More of the same, all the way round the outside of the map. */
export function beyond({ width, height }: MapDefinition, margin: number): RockShape {
  const box = (by: number) => [
    { x: -by, y: -by },
    { x: width + by, y: -by },
    { x: width + by, y: height + by },
    { x: -by, y: height + by },
  ];
  return { outline: box(margin), holes: [box(-OVERLAP)] };
}
