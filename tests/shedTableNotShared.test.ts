/**
 * @vitest-environment node
 *
 * The seed shed's crafting table is put there by every player's own game. A table
 * shared by an older version of the game stood elsewhere, and the world wins over
 * our copy, so listening to it would move ours back or show a second one.
 */
import { afterEach, expect, it, vi } from 'vitest';

const firestore = vi.hoisted(() => ({ answer: (_snapshot: unknown) => {} }));
vi.mock('firebase/firestore', () => ({
  collection: () => ({}),
  doc: () => ({}),
  setDoc: vi.fn(),
  deleteDoc: vi.fn(),
  onSnapshot: (_ref: unknown, _options: unknown, next: typeof firestore.answer) => {
    firestore.answer = next;
    return () => {};
  },
}));
vi.mock('../firebase/config', () => ({
  getFirebaseDb: () => ({}),
  isFirebaseInitialized: () => true,
}));
vi.mock('../firebase/authService', () => ({ authService: { isAuthenticated: () => true } }));

import { sharedPlacedItemsService as service } from '../firebase/sharedPlacedItemsService';
import { sharedPlacedItemsManager } from '../multiplayer/sharedPlacedItems';

afterEach(() => service.stopListening());

it('ignores crafting tables other games left in the shed, and never counts them as ours to delete', () => {
  const shared = (id: string, itemId: string, mapId = 'seed_shed') => ({
    id,
    metadata: { hasPendingWrites: false },
    data: () => ({ id, itemId, mapId, image: '/x.png', position: { x: 3, y: 7 }, timestamp: 1 }),
  });
  const docs = [
    shared('crafting_table_shed', 'crafting_table'),
    shared('decoration_old', 'crafting_table'),
    shared('somebodys-bench', 'furniture_garden_bench'),
  ];
  service.startListening('seed_shed');
  firestore.answer({
    docs,
    docChanges: () => docs.map((doc) => ({ type: 'added', doc })),
    metadata: { fromCache: false },
  });

  expect(sharedPlacedItemsManager.getIds()).toEqual(['somebodys-bench']);
  expect(service.getPublishedIds()).toEqual(['somebodys-bench']);
});
