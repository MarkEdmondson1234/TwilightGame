/**
 * A mine level while it is being built: its tiles, and which of them a body can
 * actually stand on.
 *
 * "The tile is mine floor" is not that question. Columns, lakes and crystals
 * are drawn from one anchor tile and their solid part lies over neighbouring
 * floor tiles, so a check of the grid alone put the goblin inside scenery in
 * about one cave in six.
 */
import { TILE_LEGEND, PLAYER_SIZE } from '../../constants';
import { isTileSolid, TileType, type Position } from '../../types';
import { metadataCache } from '../../utils/MetadataCache';

/** Half a player or creature. Both are the same size (NPCManager's NPC_SIZE). */
const HALF_BODY = PLAYER_SIZE / 2;

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Where a mine entrance is entered from: half a tile below its anchor. From the
 * anchor itself, the ground in front of the rocks was only just within range,
 * and the prompt came and went as the player shuffled about. (Not moved
 * sideways: the marker over a door is already drawn half a tile across.)
 */
export const doorwayOf = ({ x, y }: Position): Position => ({ x, y: y + 0.5 });

/** How far a point is from the nearest edge of a box; 0 inside it. */
export function distanceToBox(at: Position, box: Box): number {
  const dx = Math.max(box.left - at.x, 0, at.x - box.right);
  const dy = Math.max(box.top - at.y, 0, at.y - box.bottom);
  return Math.hypot(dx, dy);
}

/** Whether a body centred on `at` overlaps the box. */
const touches = (box: Box, at: Position): boolean =>
  at.x + HALF_BODY > box.left &&
  at.x - HALF_BODY < box.right &&
  at.y + HALF_BODY > box.top &&
  at.y - HALF_BODY < box.bottom;

/** The solid part of whatever is anchored on a tile, or null if it can be walked over. */
export function solidBoxOf(tile: TileType, x: number, y: number): Box | null {
  const legend = TILE_LEGEND[tile];
  if (!legend || !isTileSolid(legend.collisionType)) return null;
  const sprite = metadataCache.getMetadata(tile);
  if (!sprite) return { left: x, top: y, right: x + 1, bottom: y + 1 };
  const left = x + (sprite.collisionOffsetX ?? sprite.offsetX);
  const top = y + (sprite.collisionOffsetY ?? sprite.offsetY);
  return {
    left,
    top,
    right: left + (sprite.collisionWidth ?? sprite.spriteWidth),
    bottom: top + (sprite.collisionHeight ?? sprite.spriteHeight),
  };
}

export class MineGrid {
  readonly width: number;
  readonly height: number;
  /** How many solid things stop a body standing at each tile's centre. */
  private readonly blockers: Uint8Array;

  constructor(readonly tiles: TileType[][]) {
    this.height = tiles.length;
    this.width = tiles[0].length;
    this.blockers = new Uint8Array(this.width * this.height);
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) this.count(tiles[y][x], x, y, 1);
    }
  }

  isFree(x: number, y: number): boolean {
    return this.contains(x, y) && this.blockers[y * this.width + x] === 0;
  }

  put(x: number, y: number, tile: TileType): void {
    this.count(this.tiles[y][x], x, y, -1);
    this.tiles[y][x] = tile;
    this.count(tile, x, y, 1);
  }

  /** Walking distance in tiles from `from` to every tile; -1 where nobody can get. */
  distancesFrom(from: Position): Int16Array {
    const distances = new Int16Array(this.width * this.height).fill(-1);
    if (!this.isFree(from.x, from.y)) return distances;
    const queue = [from.y * this.width + from.x];
    distances[queue[0]] = 0;
    for (let head = 0; head < queue.length; head++) {
      const index = queue[head];
      const x = index % this.width;
      const y = (index - x) / this.width;
      for (const [dx, dy] of [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ]) {
        const next = (y + dy) * this.width + x + dx;
        if (!this.isFree(x + dx, y + dy) || distances[next] !== -1) continue;
        distances[next] = distances[index] + 1;
        queue.push(next);
      }
    }
    return distances;
  }

  /**
   * Put something solid down only if everywhere that could be walked to still
   * can be, other than the ground it stands on. Returns whether it stayed.
   */
  tryPut(x: number, y: number, tile: TileType, from: Position): boolean {
    const before = this.distancesFrom(from);
    const previous = this.tiles[y][x];
    this.put(x, y, tile);
    const after = this.distancesFrom(from);
    const cutOff = before.some(
      (distance, index) => distance >= 0 && after[index] < 0 && this.blockers[index] === 0
    );
    if (!cutOff && after[from.y * this.width + from.x] === 0) return true;
    this.put(x, y, previous);
    return false;
  }

  /** Whether the solid thing at a tile is within `reach` of anywhere in `steps`. */
  withinReach(x: number, y: number, reach: number, steps: Int16Array): boolean {
    const box = solidBoxOf(this.tiles[y][x], x, y);
    return (
      !!box &&
      steps.some((distance, index) => {
        if (distance < 0) return false;
        const column = index % this.width;
        const at = { x: column + 0.5, y: (index - column) / this.width + 0.5 };
        return distanceToBox(at, box) <= reach;
      })
    );
  }

  /** The floor tile nearest to `target` that can be walked to from `from`. */
  nearestReachable(target: Position, from: Position): Position | null {
    const steps = this.distancesFrom(from);
    return (
      this.floorByDistance(target).find(({ x, y }) => steps[y * this.width + x] >= 0) ?? null
    );
  }

  /**
   * Where a passage can open near `target`: on ground that can be walked to,
   * without its rocks closing a tunnel or landing on whoever is at `keepOff`.
   */
  roomForPassage(target: Position, from: Position, keepOff?: Position): Position | null {
    const steps = this.distancesFrom(from);
    for (const { x, y } of this.floorByDistance(target)) {
      if (steps[y * this.width + x] < 0) continue;
      const box = solidBoxOf(TileType.MINE_ENTRANCE, x, y);
      if (box && keepOff && touches(box, keepOff)) continue;
      const before = this.tiles[y][x];
      if (!this.tryPut(x, y, TileType.MINE_ENTRANCE, from)) continue;
      this.put(x, y, before);
      return { x, y };
    }
    return null;
  }

  private floorByDistance(target: Position): Position[] {
    const floor: Position[] = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.tiles[y][x] === TileType.MINE_FLOOR) floor.push({ x, y });
      }
    }
    const distance = ({ x, y }: Position) => Math.hypot(x - target.x, y - target.y);
    return floor.sort((a, b) => distance(a) - distance(b));
  }

  private contains(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  private count(tile: TileType, x: number, y: number, by: 1 | -1): void {
    const box = solidBoxOf(tile, x, y);
    if (!box) return;
    const firstX = Math.max(0, Math.floor(box.left - HALF_BODY - 0.5));
    const lastX = Math.min(this.width - 1, Math.ceil(box.right + HALF_BODY - 0.5));
    const firstY = Math.max(0, Math.floor(box.top - HALF_BODY - 0.5));
    const lastY = Math.min(this.height - 1, Math.ceil(box.bottom + HALF_BODY - 0.5));
    for (let ty = firstY; ty <= lastY; ty++) {
      for (let tx = firstX; tx <= lastX; tx++) {
        if (touches(box, { x: tx + 0.5, y: ty + 0.5 })) this.blockers[ty * this.width + tx] += by;
      }
    }
  }
}
