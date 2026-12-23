/**
 * What this player has dug out and beaten in the mines today.
 *
 * A cave is rebuilt from its seed every time it is entered, so without this a
 * rock would be back as soon as you stepped outside. The caves themselves
 * change each real day, which is also when this is forgotten.
 *
 * It belongs to the player, not the cave: a friend in the same cave still has
 * their own rocks to break.
 */
import { TileType, type MapDefinition, type Position } from '../types';
import { debugLog } from './debugLog';
import { reportErrorOnce } from './errorReporting';
import { writeProgress } from './localProgress';

export const MINE_PROGRESS_KEY = 'twilight_mine_day';
const CAVE_ID = /^cave_\d+$/;

interface MineDay {
  day: string;
  /** Cave map id → dug tiles as "x,y" */
  dug: Record<string, string[]>;
  /** NPC ids of beaten creatures. Their ids carry the seed, so they are never reused. */
  beaten: string[];
}

export const isMine = (mapId: string | null | undefined): mapId is string =>
  !!mapId && CAVE_ID.test(mapId);

const today = () => new Date().toISOString().slice(0, 10);

function load(keepMapId?: string): MineDay {
  const empty: MineDay = { day: today(), dug: {}, beaten: [] };
  try {
    const raw = localStorage.getItem(MINE_PROGRESS_KEY);
    if (!raw) return empty;
    const saved = JSON.parse(raw) as MineDay;
    if (saved.day === empty.day) return saved;
    // A new day: only the cave the player is still standing in from yesterday matters.
    const stillIn = keepMapId ? saved.dug[keepMapId] : undefined;
    return stillIn && keepMapId ? { ...empty, dug: { [keepMapId]: stillIn } } : empty;
  } catch (error) {
    debugLog('Mine', 'Mine progress unreadable, starting afresh', error);
    return empty;
  }
}

function save(day: MineDay): void {
  try {
    writeProgress(MINE_PROGRESS_KEY, JSON.stringify(day));
  } catch (error) {
    // The rock is still broken for this visit; it will only be back next time.
    reportErrorOnce(error, 'persistence', { what: 'mine progress' });
  }
}

export function recordDug(mapId: string, tiles: Position[]): void {
  const day = load(mapId);
  day.dug[mapId] = [...(day.dug[mapId] ?? []), ...tiles.map(({ x, y }) => `${x},${y}`)];
  save(day);
}

/** Safe to call for any beaten enemy; only those that belong to a mine are kept. */
export function recordBeaten(npcId: string, mapId: string | null): void {
  if (!isMine(mapId)) return;
  const day = load(mapId);
  day.beaten.push(npcId);
  save(day);
}

/** Take what has already been dug and beaten out of a freshly generated cave. */
export function applyMineProgress(map: MapDefinition): MapDefinition {
  if (!isMine(map.id)) return map;
  const { dug, beaten } = load();
  for (const tile of dug[map.id] ?? []) {
    const [x, y] = tile.split(',').map(Number);
    // The goblin's passage may have opened where a rock used to be.
    if (map.grid[y]?.[x] === undefined || map.grid[y][x] === TileType.MINE_ENTRANCE) continue;
    map.grid[y][x] = TileType.MINE_FLOOR;
  }
  if (beaten.length > 0) map.npcs = map.npcs?.filter((npc) => !beaten.includes(npc.id));
  return map;
}
