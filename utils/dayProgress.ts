/**
 * What this player has changed today on maps that are made on arrival.
 *
 * Such a map is rebuilt from its seed every time it is entered, so without this
 * a broken rock or a cleared bramble would be back as soon as you stepped out.
 * The maps themselves change each real day, which is also when this is forgotten.
 *
 * It belongs to the player, not the map: a friend in the same place still has
 * their own rocks to break.
 */
import { TileType, type MapDefinition, type Position } from '../types';
import { debugLog } from './debugLog';
import { reportErrorOnce } from './errorReporting';
import { writeProgress } from './localProgress';

interface Day {
  day: string;
  /** Map id → cleared tiles as "x,y" */
  dug: Record<string, string[]>;
  /** NPC ids of beaten creatures. Their ids carry the seed, so they are never reused. */
  beaten: string[];
}

interface Config {
  /** Where it is stored: one of PROGRESS_KEYS in localProgress.ts. */
  key: string;
  isHere: (mapId: string | null | undefined) => mapId is string;
  /** What is left where something was cleared. */
  ground: TileType;
}

const today = () => new Date().toISOString().slice(0, 10);

export class DayProgress {
  constructor(private readonly config: Config) {}

  recordCleared(mapId: string, tiles: Position[]): void {
    const day = this.load(mapId);
    day.dug[mapId] = [...(day.dug[mapId] ?? []), ...tiles.map(({ x, y }) => `${x},${y}`)];
    this.save(day);
  }

  /** Safe to call for any beaten enemy; only those that belong here are kept. */
  recordBeaten(npcId: string, mapId: string | null): void {
    if (!this.config.isHere(mapId)) return;
    const day = this.load(mapId);
    day.beaten.push(npcId);
    this.save(day);
  }

  /** Take what has already been cleared and beaten out of a freshly generated map. */
  apply(map: MapDefinition): MapDefinition {
    if (!this.config.isHere(map.id)) return map;
    const { dug, beaten } = this.load();
    for (const tile of dug[map.id] ?? []) {
      const [x, y] = tile.split(',').map(Number);
      // The goblin's passage may have opened where a rock used to be.
      if (map.grid[y]?.[x] === undefined || map.grid[y][x] === TileType.MINE_ENTRANCE) continue;
      map.grid[y][x] = this.config.ground;
    }
    if (beaten.length > 0) map.npcs = map.npcs?.filter((npc) => !beaten.includes(npc.id));
    return map;
  }

  private load(keepMapId?: string): Day {
    const empty: Day = { day: today(), dug: {}, beaten: [] };
    try {
      const raw = localStorage.getItem(this.config.key);
      if (!raw) return empty;
      const saved = JSON.parse(raw) as Day;
      if (saved.day === empty.day) return saved;
      // A new day: only the map the player is still standing in from yesterday matters.
      const stillIn = keepMapId ? saved.dug[keepMapId] : undefined;
      return stillIn && keepMapId ? { ...empty, dug: { [keepMapId]: stillIn } } : empty;
    } catch (error) {
      debugLog('DayProgress', `${this.config.key} unreadable, starting afresh`, error);
      return empty;
    }
  }

  private save(day: Day): void {
    try {
      writeProgress(this.config.key, JSON.stringify(day));
    } catch (error) {
      // It is still cleared for this visit; it will only be back next time.
      reportErrorOnce(error, 'persistence', { what: this.config.key });
    }
  }
}
