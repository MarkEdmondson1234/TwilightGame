/** The whole path: what arriving in a shared area does to our items and to other people's. */
import { renderHook, act } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { PlacedItem } from '../types';

const world = vi.hoisted(() => ({
  answered: false,
  published: new Set<string>(),
  written: [] as string[],
  onChange: (_removed: string[]) => {},
  onAnswer: (_ids: ReadonlySet<string>) => {},
}));
const service = vi.hoisted(() => ({
  isAvailable: () => true,
  hasAnswered: () => world.answered,
  startListening: () => true,
  stopListening: () => {},
  getPublishedIds: () => [...world.published],
  deleteItem: async () => true,
  writeItem: async (item: { id: string }) => {
    world.written.push(item.id);
    return true;
  },
  onChange: (cb: typeof world.onChange) => ((world.onChange = cb), () => {}),
  onFirstAnswer: (cb: typeof world.onAnswer) => ((world.onAnswer = cb), () => {}),
}));
vi.mock('../firebase/safe', async (original) => ({
  ...(await original<object>()),
  whenFirebaseSettled: async () => true,
  getSharedPlacedItemsService: () => service,
  getAuthService: () => ({
    onAuthStateChange: () => () => {},
    getState: () => ({ isAuthenticated: true }),
  }),
}));

import { gameState } from '../GameState';
import { useSharedPlacedItemsController } from '../hooks/useSharedPlacedItemsController';
import { sharedPlacedItemsManager } from '../multiplayer/sharedPlacedItems';

const bench = (id: string, over: Partial<PlacedItem> = {}): PlacedItem => ({
  id,
  itemId: 'furniture_garden_bench',
  mapId: 'village',
  position: { x: 3, y: 4 },
  image: '/bench.png',
  timestamp: 1,
  permanent: true,
  ...over,
});
const ours = (id: string) => gameState.getAllPlacedItems().find((item) => item.id === id);

/** Come into the village, where the server holds these items. */
async function arrive(...there: PlacedItem[]) {
  sharedPlacedItemsManager.setMap('village');
  const view = renderHook(() => useSharedPlacedItemsController({ currentMapId: 'village' }));
  await act(async () => {});
  there.forEach((item) => {
    world.published.add(item.id);
    sharedPlacedItemsManager.apply(item);
  });
  await act(async () => {
    world.onChange([]);
    world.answered = true;
    world.onAnswer(new Set(there.map((item) => item.id)));
  });
  return view;
}

beforeEach(() => {
  world.answered = false;
  world.published.clear();
  world.written.length = 0;
  gameState.getAllPlacedItems().forEach((item) => gameState.removePlacedItem(item.id));
});
afterEach(() => sharedPlacedItemsManager.setMap(null));

it('sends what was put down earlier, once, and remembers that it arrived', async () => {
  gameState.addPlacedItem(bench('hung-offline'));
  const { unmount } = await arrive();
  expect(world.written).toEqual(['hung-offline']);
  expect(ours('hung-offline')?.wasShared).toBe(true);
  unmount();
});

it('lets go of a bench that somebody picked up while we were away', async () => {
  gameState.addPlacedItem(bench('taken', { wasShared: true }));
  const { unmount } = await arrive();
  expect(ours('taken')).toBeUndefined();
  expect(world.written).toEqual([]);
  unmount();
});

it('follows furniture that somebody moved, instead of moving it back', async () => {
  gameState.addPlacedItem(bench('starter'));
  const { unmount } = await arrive(bench('starter', { position: { x: 9, y: 9 } }));
  expect(ours('starter')?.position).toEqual({ x: 9, y: 9 });
  expect(world.written).toEqual([]);
  unmount();
});

it('decides nothing before the server has answered', async () => {
  gameState.addPlacedItem(bench('kept', { wasShared: true }));
  sharedPlacedItemsManager.setMap('village');
  const { unmount } = renderHook(() => useSharedPlacedItemsController({ currentMapId: 'village' }));
  await act(async () => world.onChange([]));
  gameState.addPlacedItem(bench('new'));
  expect(ours('kept')).toBeDefined();
  expect(world.written).toEqual([]);
  unmount();
});

it('leaves the bedroom to each player: nothing sent, nobody else’s bed on top of theirs', async () => {
  const bedroom = { mapId: 'home_upstairs' };
  gameState.addPlacedItem(bench('my-bed', { ...bedroom, wasShared: true }));
  const listen = vi.spyOn(service, 'startListening');
  world.answered = true;
  world.published.add('someone-elses-bed');
  const { unmount } = renderHook(() =>
    useSharedPlacedItemsController({ currentMapId: 'home_upstairs' })
  );
  await act(async () => {});
  await act(async () => gameState.addPlacedItem(bench('my-plant', bedroom)));

  expect(listen).not.toHaveBeenCalled();
  expect(world.written).toEqual([]);
  expect(gameState.getPlacedItems('home_upstairs').map((item) => item.id)).toEqual([
    'my-bed',
    'my-plant',
  ]);
  unmount();
});

it('never sends the seed shed’s crafting table, which every game has already', async () => {
  const shed = { mapId: 'seed_shed' };
  gameState.addPlacedItem(bench('crafting_table_shed', { ...shed, itemId: 'crafting_table' }));
  gameState.addPlacedItem(bench('shed-bench', shed));
  sharedPlacedItemsManager.setMap('seed_shed');
  const { unmount } = renderHook(() =>
    useSharedPlacedItemsController({ currentMapId: 'seed_shed' })
  );
  await act(async () => {});
  await act(async () => {
    world.answered = true;
    world.onAnswer(new Set());
  });
  expect(world.written).toEqual(['shed-bench']);
  expect(ours('crafting_table_shed')).toBeDefined();
  unmount();
});
