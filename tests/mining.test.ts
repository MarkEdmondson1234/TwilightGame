/**
 * Swinging a pickaxe: what it takes to break a rock, what the player gets, and
 * that a mined-out cave stays mined out for the day. If the last one breaks,
 * stepping outside and back in is an endless supply of gold.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MINE_ROCKS } from '../data/mining';
import { gameState } from '../GameState';
import { mapManager } from '../maps/MapManager';
import { generateRandomCave } from '../maps/procedural';
import { TileType, type Position } from '../types';
import { eventBus, GameEvent } from '../utils/EventBus';
import { inventoryManager } from '../utils/inventoryManager';
import { applyMineProgress, recordBeaten } from '../utils/mineProgress';
import { ORE_LEVELS } from '../maps/mine/themes';
import { isInReach, rockAt, swingAt } from '../utils/mining';
import {
  handleNigelUpgrade,
  NIGEL_UPGRADE_NODE,
  PICKAXE_UPGRADES,
} from '../utils/npcs/mine/nigelPickaxes';
import { handleDialogueAction } from '../utils/dialogueHandlers';

const SEED = 7919;
const ID = `cave_${SEED}`;

function enter(depth: number = ORE_LEVELS.copper) {
  const cave = applyMineProgress(generateRandomCave(SEED, depth));
  mapManager.registerMap(cave);
  mapManager.loadMap(cave.id);
  return cave;
}

function find(tile: TileType): Position {
  const { grid } = mapManager.getCurrentMap()!;
  const y = grid.findIndex((row) => row.includes(tile));
  return { x: grid[y].indexOf(tile), y };
}

const target = (tile: TileType) => {
  const { x, y } = find(tile);
  return rockAt({ x: x + 0.5, y: y + 0.5 }, ID)!;
};

beforeEach(() => {
  // tests/setup.ts stubs localStorage with one that forgets everything.
  const stored = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  });
  vi.useRealTimers();
  inventoryManager.loadInventory([], []);
  enter();
});

describe('mining', () => {
  it('sends a player with no pickaxe to Nigel', () => {
    const result = swingAt(target(TileType.ORE_COPPER), ID);
    expect(result).toMatchObject({ swung: false, broke: false });
    expect(result.message).toContain('Nigel');
  });

  it('breaks copper in as many swings as it says, and gives the ore', () => {
    inventoryManager.addItem('tool_pickaxe');
    const redraw = vi.fn();
    const stop = eventBus.on(GameEvent.MAP_TILE_CHANGED, redraw);
    const copper = target(TileType.ORE_COPPER);
    const hits = MINE_ROCKS.get(TileType.ORE_COPPER)!.toughness;
    for (let i = 1; i < hits; i++) expect(swingAt(copper, ID).broke).toBe(false);
    expect(swingAt(copper, ID).broke).toBe(true);
    stop();
    expect(inventoryManager.getQuantity('copper_ore')).toBeGreaterThan(0);
    expect(mapManager.getCurrentMap()!.grid[copper.y][copper.x]).toBe(TileType.MINE_FLOOR);
    expect(redraw).toHaveBeenCalledTimes(1);
  });

  it('needs a better pickaxe for harder rock', () => {
    inventoryManager.addItem('tool_pickaxe');
    const gold = { x: 1, y: 1, tile: TileType.ORE_GOLD, rock: MINE_ROCKS.get(TileType.ORE_GOLD)! };
    expect(swingAt(gold, ID).message).toContain('iron');
    inventoryManager.addItem('tool_pickaxe_iron');
    expect(swingAt(gold, ID).swung).toBe(true);
  });

  it('brings a cracked wall down all at once', () => {
    enter(1); // Deeper levels have two
    inventoryManager.addItem('tool_pickaxe');
    const wall = target(TileType.CRACKED_WALL);
    while (!swingAt(wall, ID).broke);
    expect(mapManager.getCurrentMap()!.grid.flat()).not.toContain(TileType.CRACKED_WALL);
  });

  it('is only for the mines, and only from close by', () => {
    const copper = target(TileType.ORE_COPPER);
    expect(rockAt({ x: copper.x + 0.5, y: copper.y + 0.5 }, 'king_lava_frog_lair')).toBeNull();
    expect(isInReach({ x: copper.x + 5, y: copper.y }, copper)).toBe(false);
  });
});

describe('a cave over the course of a day', () => {
  it('stays mined and its creatures stay beaten until tomorrow', () => {
    vi.useFakeTimers({ now: new Date('2026-12-23T10:00:00Z') });
    inventoryManager.addItem('tool_pickaxe');
    enter(1); // Where Nigel lives
    const coal = target(TileType.ORE_COAL);
    while (!swingAt(coal, ID).broke);
    const creature = enter(1).npcs!.find((npc) => npc.hostileConfig)!;
    recordBeaten(creature.id, ID);

    const later = enter(1);
    expect(later.grid[coal.y][coal.x]).toBe(TileType.MINE_FLOOR);
    expect(later.npcs!.some((npc) => npc.id === creature.id)).toBe(false);
    expect(later.npcs!.some((npc) => npc.name === 'Nigel')).toBe(true);

    vi.setSystemTime(new Date('2026-12-24T10:00:00Z'));
    expect(enter(1).grid[coal.y][coal.x]).toBe(TileType.ORE_COAL);
  });
});

describe('Nigel’s pickaxe upgrades', () => {
  it('go from none to copper to iron, and only for the full price', () => {
    const ask = () => handleDialogueAction('nigel', NIGEL_UPGRADE_NODE);
    const make = () => handleNigelUpgrade('nigel_upgrade_make');
    expect(ask()).toBe('nigel_upgrade_none');

    inventoryManager.addItem('tool_pickaxe');
    expect(ask()).toBe('nigel_offer_tool_pickaxe_copper');
    gameState.addGold(1000);
    const gold = gameState.getGold();
    expect(make()).toBe('nigel_upgrade_short');
    expect(gameState.getGold()).toBe(gold);

    let left = gold;
    for (const { to, materials, gold: price } of PICKAXE_UPGRADES) {
      for (const m of materials) inventoryManager.addItem(m.itemId, m.quantity);
      expect(make()).toBe('nigel_upgrade_done');
      left -= price;
      expect(inventoryManager.hasItem(to)).toBe(true);
      expect(materials.filter((m) => inventoryManager.hasItem(m.itemId))).toEqual([]);
      expect(gameState.getGold()).toBe(left);
    }
    expect(ask()).toBe('nigel_upgrade_best');
  });
});
