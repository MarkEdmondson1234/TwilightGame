/**
 * Travelling between stops a player has already reached: the mine lift, and the
 * waystones in the forest. It belongs to the player, so a friend who has never
 * been past level 3 cannot ride to 20.
 */
import { mapManager } from '../maps/MapManager';
import { distanceToBox, solidBoxOf } from '../maps/mine/mineGrid';
import { npcManager } from '../NPCManager';
import type { Position, TileType } from '../types';
import { reportErrorOnce } from './errorReporting';
import { writeProgress } from './localProgress';
import { metadataCache } from './MetadataCache';

interface StopConfig {
  /** Where the furthest stop is stored: one of the FURTHEST_KEYS in localProgress.ts. */
  key: string;
  tile: TileType;
  position: Position;
  /** How near you must stand to use it, in tiles. */
  reach: number;
  /** A stop every this many levels, as well as one at the start. */
  every: number;
  isHere: (mapId: string) => boolean;
  open: () => void;
}

export class StopTravel {
  /** Kept for this visit even if the device cannot store it. */
  private furthestThisVisit = 1;

  constructor(private readonly config: StopConfig) {}

  /** The furthest stop this player has reached. */
  furthest(): number {
    const saved = Number(localStorage.getItem(this.config.key));
    return Math.max(this.furthestThisVisit, Number.isFinite(saved) ? saved : 1);
  }

  /** Every stop they can use, nearest first. */
  available(): number[] {
    const stops = [1];
    const furthest = this.furthest();
    for (let depth = this.config.every; depth <= furthest; depth += this.config.every)
      stops.push(depth);
    return stops;
  }

  /** The first stop still to be reached. */
  next(): number {
    return (Math.floor(this.furthest() / this.config.every) + 1) * this.config.every;
  }

  /** Note arriving somewhere. Returns whether that opened a new stop. */
  arrive(depth: number): boolean {
    if (depth % this.config.every !== 0 || depth <= this.furthest()) return false;
    this.furthestThisVisit = depth;
    try {
      writeProgress(this.config.key, String(depth));
    } catch (error) {
      reportErrorOnce(error, 'persistence', { what: this.config.key });
    }
    return true;
  }

  /** Whether its picture covers a clicked point. */
  isAt(point: Position, mapId: string): boolean {
    if (!this.stands(mapId)) return false;
    const { position, tile } = this.config;
    const sprite = metadataCache.getMetadata(tile)!;
    const left = position.x + sprite.offsetX;
    const top = position.y + sprite.offsetY;
    return (
      point.x >= left &&
      point.x <= left + sprite.spriteWidth &&
      point.y >= top &&
      point.y <= top + sprite.spriteHeight
    );
  }

  isInReach(player: Position, mapId: string): boolean {
    if (!this.stands(mapId)) return false;
    const { position, tile, reach } = this.config;
    return distanceToBox(player, solidBoxOf(tile, position.x, position.y)!) <= reach;
  }

  open(): void {
    this.config.open();
  }

  /** The action key or button. Somebody to talk to comes first. Returns whether it opened. */
  openNearby(player: Position, mapId: string): boolean {
    if (!this.isInReach(player, mapId) || npcManager.getNPCAtPosition(player)) return false;
    this.open();
    return true;
  }

  private stands(mapId: string): boolean {
    const { position, tile, isHere } = this.config;
    return isHere(mapId) && mapManager.getCurrentMap()?.grid[position.y]?.[position.x] === tile;
  }
}
