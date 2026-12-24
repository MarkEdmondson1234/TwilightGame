import { beforeEach, describe, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({
  started: false,
  done: false,
  data: {} as Record<string, unknown>,
  items: {} as Record<string, number>,
  placed: [] as Array<{ id: string; itemId: string; mapId: string; permanent?: boolean }>,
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
  it('keeps one table in the shed, and clears the old one out of the bedroom', () => {
    // A save from when the lesson's table stood in the player's room.
    state.placed = [
      { id: 'tiny_wreath_crafting_table', itemId: 'crafting_table', mapId: 'home_upstairs' },
      { id: 'my_bed', itemId: 'furniture_bed', mapId: 'home_upstairs' },
    ];
    expect(ensureShedCraftingTable()).toBe(true);
    expect(ensureShedCraftingTable()).toBe(false);
    startTinyWreathLesson();
    expect(state.placed.map((item) => [item.id, item.mapId])).toEqual([
      ['my_bed', 'home_upstairs'],
      [SHED_CRAFTING_TABLE.id, 'seed_shed'],
    ]);
  });
  it('clears the bedroom even when Mushra has already left her table in the shed', () => {
    state.placed = [
      { id: SHED_CRAFTING_TABLE.id, itemId: 'crafting_table', mapId: 'seed_shed' },
      { id: 'tiny_wreath_crafting_table', itemId: 'crafting_table', mapId: 'home_upstairs' },
    ];
    expect(ensureShedCraftingTable()).toBe(false);
    expect(state.placed.map((item) => item.id)).toEqual([SHED_CRAFTING_TABLE.id]);
  });
});
