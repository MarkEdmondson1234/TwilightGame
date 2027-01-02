import { beforeEach, describe, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({
  started: false,
  done: false,
  data: {} as Record<string, unknown>,
  items: {} as Record<string, number>,
  placed: [] as Array<{
    id: string;
    itemId: string;
    mapId: string;
    position: { x: number; y: number };
    customScale?: number;
  }>,
}));
vi.mock('../GameState', () => ({
  gameState: {
    startQuest: () => {
      state.started = true;
    },
    isQuestStarted: () => state.started,
    isQuestCompleted: () => state.done,
    completeQuest: () => {
      state.done = true;
    },
    getQuestData: (_q: string, key: string) => state.data[key],
    setQuestData: (_q: string, key: string, value: unknown) => {
      state.data[key] = value;
    },
    getAllPlacedItems: () => state.placed,
    addPlacedItem: (item: (typeof state.placed)[number]) => {
      state.placed.push(item);
    },
    removePlacedItem: (id: string) => {
      state.placed = state.placed.filter((item) => item.id !== id);
    },
  },
}));
vi.mock('../utils/inventoryManager', () => ({
  inventoryManager: {
    addItem: (id: string, n: number) => {
      state.items[id] = (state.items[id] ?? 0) + n;
      return true;
    },
    getQuantity: (id: string) => state.items[id] ?? 0,
  },
}));
vi.mock('../utils/activityLeadStorage', () => ({ rememberActivityLead: vi.fn() }));
import {
  startTinyWreathLesson,
  finishTinyWreathLesson,
  readTinyWreathNextStep,
  ensureShedCraftingTable,
  SHED_CRAFTING_TABLE,
} from '../utils/tinyWreathLesson';
import { eventBus, GameEvent } from '../utils/EventBus';
beforeEach(() => {
  state.started = false;
  state.done = false;
  state.data = {};
  state.items = {};
  state.placed = [];
});
describe('tiny wreath starter lesson', () => {
  it('keeps a lesson started with Mum playable without collecting the basket again', () => {
    state.started = true;
    state.data = { crop_lavender: true, heather_sprig: true };
    state.items = { crop_lavender: 2, heather_sprig: 2 };
    const step = readTinyWreathNextStep()!;
    expect(step.details.join(' ')).not.toContain('Mum');
    finishTinyWreathLesson();
    expect(state.done).toBe(true);
  });
  it('supplies exactly four valid materials once, including after save restoration', () => {
    startTinyWreathLesson();
    state.data = JSON.parse(JSON.stringify(state.data));
    startTinyWreathLesson();
    expect(state.items).toEqual({ crop_lavender: 2, heather_sprig: 2 });
    expect(readTinyWreathNextStep()?.action).toContain('Arrange');
    state.items = {};
    startTinyWreathLesson();
    expect(state.items).toEqual({});
    expect(readTinyWreathNextStep()?.action).toContain('Gather');
  });
  it('accepts replacement materials and completion never depends on another quest', () => {
    expect(readTinyWreathNextStep()).toBeUndefined();
    startTinyWreathLesson();
    state.items = { straw: 4 };
    expect(readTinyWreathNextStep()?.action).toContain('Arrange');
    const publish = vi.fn();
    const off = eventBus.on(GameEvent.PLAYER_MILESTONE, publish);
    finishTinyWreathLesson();
    finishTinyWreathLesson();
    expect(publish).toHaveBeenCalledExactlyOnceWith({ milestoneId: 'tiny-wreath' });
    expect(readTinyWreathNextStep()).toBeUndefined();
    off();
  });
  it('cannot complete a lesson that was never accepted', () => {
    finishTinyWreathLesson();
    expect(state.done).toBe(false);
  });
  it('points at the crafting table in the seed shed, not the communal easel', () => {
    startTinyWreathLesson();
    const step = readTinyWreathNextStep()!;
    expect(step.where).toMatch(/seed shed/i);
    expect(`${step.where} ${step.details.join(' ')}`).not.toMatch(/easel|upstairs/i);
  });
  it('removes old fixed tables but keeps a player’s portable bedroom table', () => {
    const at = (id: string, itemId: string, mapId: string, x: number, y: number) => ({
      id,
      itemId,
      mapId,
      position: { x, y },
    });
    state.placed = [
      at('tiny_wreath_crafting_table', 'crafting_table', 'home_upstairs', 2, 4),
      at('my_bed', 'furniture_bed', 'home_upstairs', 2, 5),
      at('my_table', 'portable_crafting_table', 'home_upstairs', 4, 5),
      at('decoration_old', 'crafting_table', 'seed_shed', 3, 5),
      at(SHED_CRAFTING_TABLE.id, 'crafting_table', 'seed_shed', 3, 7),
      at('quest_crafting_table', 'crafting_table', 'village', 15, 24),
    ];
    expect(ensureShedCraftingTable()).toBe(true);
    expect(ensureShedCraftingTable()).toBe(false);
    startTinyWreathLesson();
    expect(state.placed.map((item) => item.id)).toEqual([
      'my_bed',
      'my_table',
      'quest_crafting_table',
      SHED_CRAFTING_TABLE.id,
    ]);
    expect(state.placed.at(-1)).toMatchObject(SHED_CRAFTING_TABLE);
  });
});
