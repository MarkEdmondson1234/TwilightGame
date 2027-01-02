/**
 * RetainedTileGrid - Coordinate-keyed display state and dirty tracking for TileLayer
 *
 * Keeps one retained TileEntry per map coordinate on map load so tile-boundary
 * crossings toggle visibility on entries entering/leaving visibleRange instead of
 * rebuilding unchanged interior tiles on every camera step (PERFORMANCE_MOBILE_PLAN §6B).
 */

import type * as PIXI from 'pixi.js';
import { calculateScanBounds, isInViewport, type VisibleRange } from '../viewportUtils';

export type TileDisplayObject = PIXI.Sprite | PIXI.TilingSprite | PIXI.Graphics;

export interface TileTextureBinding {
  url: string;
  texture: PIXI.Texture | undefined;
}

export interface TileEntry {
  readonly x: number;
  readonly y: number;
  built: boolean;
  dirty: boolean;
  hasFarmOrSoil: boolean;
  /** Keys in TileLayer.sprites owned by this coordinate (lazily allocated when built). */
  ownedKeys: Set<string> | null;
  /** Subset of owned display objects that should be shown while (x, y) is inside visibleRange. */
  activeSprites: TileDisplayObject[];
  /** Texture bindings resolved during the last build, used to detect late arrivals or eviction. */
  textures: TileTextureBinding[];
}

const EMPTY_SPRITES: TileDisplayObject[] = [];
const EMPTY_TEXTURES: TileTextureBinding[] = [];

/** Pack 16-bit signed tile coordinates into one 32-bit integer key without heap allocation. */
export function packTileCoord(x: number, y: number): number {
  return ((y & 0xffff) << 16) | (x & 0xffff);
}

function createTileEntry(x: number, y: number): TileEntry {
  return {
    x,
    y,
    built: false,
    dirty: false,
    hasFarmOrSoil: false,
    ownedKeys: null,
    activeSprites: EMPTY_SPRITES,
    textures: EMPTY_TEXTURES,
  };
}

function setEntryVisible(entry: TileEntry, visible: boolean): void {
  const sprites = entry.activeSprites;
  for (let i = 0; i < sprites.length; i++) {
    sprites[i].visible = visible;
  }
}

function rangesEqual(a: VisibleRange, b: VisibleRange): boolean {
  return a.minX === b.minX && a.maxX === b.maxX && a.minY === b.minY && a.maxY === b.maxY;
}

export class RetainedTileGrid {
  private readonly entries = new Map<number, TileEntry>();
  private mapWidth = 0;
  private mapHeight = 0;

  /** Pre-populate coordinate-keyed tile entries for a newly loaded map. */
  resetForMap(width: number, height: number): void {
    this.entries.clear();
    this.mapWidth = width;
    this.mapHeight = height;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        this.entries.set(packTileCoord(x, y), createTileEntry(x, y));
      }
    }
  }

  clear(): void {
    this.entries.clear();
    this.mapWidth = 0;
    this.mapHeight = 0;
  }

  get(x: number, y: number): TileEntry | undefined {
    return this.entries.get(packTileCoord(x, y));
  }

  getOrCreate(x: number, y: number): TileEntry {
    const key = packTileCoord(x, y);
    let entry = this.entries.get(key);
    if (!entry) {
      entry = createTileEntry(x, y);
      this.entries.set(key, entry);
    }
    return entry;
  }

  /** Record ownership of a display object under coordinate (x, y). */
  attachKey(
    x: number,
    y: number,
    spriteKey: string,
    sprite: TileDisplayObject,
    duringBuild: boolean
  ): void {
    const entry = this.getOrCreate(x, y);
    if (!entry.ownedKeys) {
      entry.ownedKeys = new Set<string>();
    }
    entry.ownedKeys.add(spriteKey);

    if (!duringBuild) {
      entry.built = true;
      entry.dirty = false;
      if (entry.activeSprites === EMPTY_SPRITES) {
        entry.activeSprites = [];
      }
      if (sprite.visible && !entry.activeSprites.includes(sprite)) {
        entry.activeSprites.push(sprite);
      }
    }
  }

  detachKey(x: number, y: number, spriteKey: string, sprite?: TileDisplayObject): void {
    const entry = this.get(x, y);
    if (!entry) return;
    entry.ownedKeys?.delete(spriteKey);
    if (sprite && entry.activeSprites.length > 0) {
      const idx = entry.activeSprites.indexOf(sprite);
      if (idx !== -1) entry.activeSprites.splice(idx, 1);
    }
  }

  markDirty(x: number, y: number): void {
    const entry = this.get(x, y);
    if (entry && entry.built) {
      entry.dirty = true;
    }
  }

  /** Dirty (x, y) and its 4 cardinal neighbours so adjacent soil fence checks stay accurate. */
  markDirtyWithCardinals(x: number, y: number): void {
    this.markDirty(x, y);
    this.markDirty(x - 1, y);
    this.markDirty(x + 1, y);
    this.markDirty(x, y - 1);
    this.markDirty(x, y + 1);
  }

  markAllDirty(): void {
    this.entries.forEach((entry) => {
      if (entry.built) {
        entry.dirty = true;
      }
    });
  }

  /** Dirty every previously rendered soil/plot tile and every active plot (+ cardinal neighbours). */
  markFarmAndPlotsDirty(plotPositions: Iterable<{ x: number; y: number }>): void {
    const coords: Array<{ x: number; y: number }> = [];
    this.entries.forEach((entry) => {
      if (entry.built && entry.hasFarmOrSoil) {
        coords.push({ x: entry.x, y: entry.y });
      }
    });
    for (const pos of coords) {
      this.markDirtyWithCardinals(pos.x, pos.y);
    }
    for (const pos of plotPositions) {
      this.markDirtyWithCardinals(pos.x, pos.y);
    }
  }

  /**
   * Toggle visibility only for coordinates leaving or entering visibleRange.
   * Returns false when the range did not change.
   */
  applyRange(prevRange: VisibleRange | null, nextRange: VisibleRange): boolean {
    if (prevRange && rangesEqual(prevRange, nextRange)) {
      return false;
    }

    if (!prevRange) {
      this.entries.forEach((entry) => {
        if (!entry.built) return;
        if (!isInViewport(entry.x, entry.y, nextRange)) {
          setEntryVisible(entry, false);
        } else if (!entry.dirty) {
          setEntryVisible(entry, true);
        }
      });
      return true;
    }

    const prevBounds = this.clampRange(prevRange);
    for (let y = prevBounds.startY; y <= prevBounds.endY; y++) {
      for (let x = prevBounds.startX; x <= prevBounds.endX; x++) {
        if (!isInViewport(x, y, nextRange)) {
          const entry = this.get(x, y);
          if (entry?.built) setEntryVisible(entry, false);
        }
      }
    }

    const nextBounds = this.clampRange(nextRange);
    for (let y = nextBounds.startY; y <= nextBounds.endY; y++) {
      for (let x = nextBounds.startX; x <= nextBounds.endX; x++) {
        if (!isInViewport(x, y, prevRange)) {
          const entry = this.get(x, y);
          if (entry?.built && !entry.dirty) setEntryVisible(entry, true);
        }
      }
    }

    return true;
  }

  clampRange(range: VisibleRange): { startX: number; endX: number; startY: number; endY: number } {
    if (this.mapWidth > 0 && this.mapHeight > 0) {
      return calculateScanBounds(range, this.mapWidth, this.mapHeight, 0);
    }
    return {
      startX: range.minX,
      endX: range.maxX,
      startY: range.minY,
      endY: range.maxY,
    };
  }
}
