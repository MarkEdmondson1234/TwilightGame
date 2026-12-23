/**
 * Mining: finding the rock, swinging at it, and what happens when it breaks.
 *
 * One click, tap or press of the action button is one swing. Owning a pickaxe
 * is enough — the best one is used whatever is in hand, because switching tools
 * for every rock is no fun on a phone.
 */
import { MINING } from '../constants';
import { MINE_ROCKS, PICKAXES, rollDrops, type MineRock, type Pickaxe } from '../data/mining';
import { getItem } from '../data/items';
import { mapManager } from '../maps/MapManager';
import { distanceToBox, solidBoxOf } from '../maps/mine/mineGrid';
import { TileType, type Position } from '../types';
import { audioManager } from './AudioManager';
import { characterData } from './CharacterData';
import { inventoryManager } from './inventoryManager';
import { metadataCache } from './MetadataCache';
import { isMine, recordDug } from './mineProgress';
import { staminaManager } from './StaminaManager';

export interface MineTarget extends Position {
  tile: TileType;
  rock: MineRock;
}

export interface SwingResult {
  /** False when nothing was swung: no pickaxe, too weak a one, or too tired. */
  swung: boolean;
  broke: boolean;
  /** Empty when something else has already told the player. */
  message: string;
  messageType: 'info' | 'success' | 'warning';
}

/** Damage so far to rocks that have not broken yet. Forgotten when the game closes. */
const damage = new Map<string, number>();

export const bestPickaxe = (): Pickaxe | undefined =>
  PICKAXES.find(({ itemId }) => inventoryManager.hasItem(itemId));

/** The rock drawn at a point: the tile itself, or a crystal whose picture covers it. */
export function rockAt(point: Position, mapId: string): MineTarget | null {
  if (!isMine(mapId)) return null;
  let best: MineTarget | null = null;
  let bestDistance = Infinity;
  forEachRockNear(point, (target) => {
    const sprite = metadataCache.getMetadata(target.tile);
    const left = target.x + (sprite?.offsetX ?? 0);
    const top = target.y + (sprite?.offsetY ?? 0);
    const width = sprite?.spriteWidth ?? 1;
    const height = sprite?.spriteHeight ?? 1;
    if (point.x < left || point.x > left + width || point.y < top || point.y > top + height) return;
    const distance = Math.hypot(point.x - left - width / 2, point.y - top - height / 2);
    if (distance < bestDistance) [best, bestDistance] = [target, distance];
  });
  return best;
}

/** The nearest rock a player standing here could hit. */
export function rockInReach(player: Position, mapId: string): MineTarget | null {
  if (!isMine(mapId)) return null;
  let best: MineTarget | null = null;
  let bestDistance = Infinity;
  forEachRockNear(player, (target) => {
    const distance = distanceToRock(player, target);
    if (distance <= MINING.REACH && distance < bestDistance)
      [best, bestDistance] = [target, distance];
  });
  return best;
}

export const isInReach = (player: Position, target: MineTarget): boolean =>
  distanceToRock(player, target) <= MINING.REACH;

export function swingAt(target: MineTarget, mapId: string): SwingResult {
  const { rock } = target;
  const refuse = (message: string): SwingResult => ({
    swung: false,
    broke: false,
    message,
    messageType: 'info',
  });
  const pickaxe = bestPickaxe();
  if (!pickaxe) return refuse('You need a pickaxe for that. Nigel the bat sells them!');
  if (pickaxe.power < rock.needs) {
    return refuse(
      `Too hard for this pickaxe! You need ${rock.needs === 2 ? 'a copper' : 'an iron'} one. Try asking Nigel.`
    );
  }
  // The stamina manager says so itself when the player is too tired.
  if (!staminaManager.performActivity('mine')) return refuse('');

  audioManager.playSfx('sfx_till');
  const key = `${mapId}:${target.x},${target.y}`;
  const dealt = (damage.get(key) ?? 0) + pickaxe.power;
  if (dealt < rock.toughness) {
    damage.set(key, dealt);
    const left = Math.ceil((rock.toughness - dealt) / pickaxe.power);
    return {
      swung: true,
      broke: false,
      // Once per rock: a toast for every swing buries the screen.
      message:
        dealt === pickaxe.power
          ? `Crack! ${left} more ${left === 1 ? 'hit' : 'hits'} should do it.`
          : '',
      messageType: 'info',
    };
  }

  damage.delete(key);
  const cleared = target.tile === TileType.CRACKED_WALL ? wholeCrack(target) : [target];
  for (const { x, y } of cleared) mapManager.setTile(x, y, TileType.MINE_FLOOR);
  recordDug(mapId, cleared);

  const found = rollDrops(rock);
  for (const { itemId, quantity } of found) inventoryManager.addItem(itemId, quantity);
  const { items, tools } = inventoryManager.getInventoryData();
  characterData.saveInventory(items, tools);
  const list = found
    .map(({ itemId, quantity }) => `${quantity} × ${getItem(itemId)?.displayName ?? itemId}`)
    .join(', ');
  return {
    swung: true,
    broke: true,
    message:
      target.tile === TileType.CRACKED_WALL ? `The wall crumbles away! ${list}` : `Found ${list}`,
    messageType: 'success',
  };
}

/** A cracked wall fills a whole tunnel; it all comes down together. */
function wholeCrack(start: Position): Position[] {
  const grid = mapManager.getCurrentMap()?.grid;
  const crack: Position[] = [{ x: start.x, y: start.y }];
  for (let i = 0; i < crack.length; i++) {
    for (const [dx, dy] of [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ]) {
      const x = crack[i].x + dx;
      const y = crack[i].y + dy;
      if (grid?.[y]?.[x] !== TileType.CRACKED_WALL) continue;
      if (!crack.some((tile) => tile.x === x && tile.y === y)) crack.push({ x, y });
    }
  }
  return crack;
}

function forEachRockNear(point: Position, visit: (target: MineTarget) => void): void {
  const grid = mapManager.getCurrentMap()?.grid;
  if (!grid) return;
  const range = MINING.LARGEST_ROCK;
  for (let y = Math.floor(point.y) - range; y <= Math.floor(point.y) + range; y++) {
    for (let x = Math.floor(point.x) - range; x <= Math.floor(point.x) + range; x++) {
      const tile = grid[y]?.[x];
      const rock = tile === undefined ? undefined : MINE_ROCKS.get(tile);
      if (rock) visit({ x, y, tile, rock });
    }
  }
}

/** From the middle of the player to the edge of the rock's solid part. */
function distanceToRock(player: Position, { x, y, tile }: MineTarget): number {
  const box = solidBoxOf(tile, x, y);
  return box ? distanceToBox(player, box) : Infinity;
}
