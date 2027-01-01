/** @vitest-environment node */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GameStateManager } from '../GameState';
import { cloudSaveService } from '../firebase/cloudSaveService';
import { collectProgress } from '../utils/localProgress';

const cloud = new Map<string, unknown>();
const writes = vi.fn((path: string, value: unknown) => cloud.set(path, value));
vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, path: string) => path,
  getDoc: async (path: string) => ({ exists: () => cloud.has(path), data: () => cloud.get(path) }),
  writeBatch: () => {
    const pending: (() => void)[] = [];
    return {
      set: (path: string, value: unknown) => pending.push(() => writes(path, value)),
      delete: (path: string) => pending.push(() => cloud.delete(path)),
      commit: async () => pending.forEach((write) => write()),
    };
  },
  serverTimestamp: () => 1,
}));
vi.mock('../firebase/config', () => ({
  getFirebaseDb: () => ({}),
  isFirebaseInitialized: () => true,
}));
vi.mock('../firebase/authService', () => ({
  authService: { getUserId: () => 'player', isAuthenticated: () => true },
}));
vi.mock('../services/aiChatHistory', () => ({ getAllConversationData: () => ({}) }));

const saveKey = 'twilight_game_state';
const bag = {
  id: 'photo_1',
  photoName: 'Tea',
  takenAt: 1,
  exposureNumber: 1,
  dataUrl: 'data:image/jpeg;base64,AAAA',
};
const album = {
  ...bag,
  id: 'photo_2',
  photoName: 'Garden',
  dataUrl: 'data:image/jpeg;base64,BBBB',
};
const storage = new Map<string, string>();
const setItem = vi.fn((key: string, value: string) => storage.set(key, value));

beforeEach(() => {
  cloud.clear();
  storage.clear();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem,
    removeItem: (key: string) => storage.delete(key),
    key: (i: number) => [...storage.keys()][i],
    get length() {
      return storage.size;
    },
  });
  const state = new GameStateManager().state;
  const item = { itemId: 'photo', quantity: 1, photoData: bag };
  state.inventory.items.push(item);
  state.photography = { albumPhotos: [album] };
  storage.set(saveKey, JSON.stringify(state));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it('migrates both kinds of inline photo and reopens them without bloating subsequent saves', () => {
  const game = new GameStateManager();
  expect(storage.get(saveKey)).not.toContain('dataUrl');
  expect([...storage.values()]).toEqual(expect.arrayContaining([bag.dataUrl, album.dataUrl]));
  expect(collectProgress()).toEqual({});
  setItem.mockClear();
  expect(game.flushSave()).toBe(true);
  expect(setItem.mock.calls.some(([, value]) => value.startsWith('data:'))).toBe(false);
  const reopened = new GameStateManager();
  expect(reopened.loadInventory().items).toContainEqual(
    expect.objectContaining({ photoData: bag })
  );
  expect(reopened.loadPhotographyState()?.albumPhotos).toEqual([album]);
  expect(JSON.parse(reopened.exportState()).photography.albumPhotos).toEqual([album]);
});

it('keeps a transferred photo until the last reference is successfully discarded', () => {
  const game = new GameStateManager();
  game.state.inventory.items = [];
  game.state.photography = { albumPhotos: [bag] };
  game.flushSave();
  expect([...storage.values()]).toContain(bag.dataUrl);
  expect([...storage.values()]).not.toContain(album.dataUrl);
  game.state.photography.albumPhotos = [];
  setItem.mockImplementationOnce(() => {
    throw new Error('full');
  });
  expect(game.flushSave()).toBe(false);
  expect(new GameStateManager().loadPhotographyState()?.albumPhotos).toEqual([bag]);
  game.flushSave();
  expect([...storage.values()]).not.toContain(bag.dataUrl);
});

it('retains inline data if there is no room to migrate and retries later', () => {
  setItem.mockImplementation(() => {
    throw new Error('quota');
  });
  const game = new GameStateManager();
  expect(game.loadPhotographyState()?.albumPhotos).toEqual([album]);
  expect(storage.get(saveKey)).toContain(bag.dataUrl);
  setItem.mockImplementation((key, value) => storage.set(key, value));
  expect(game.flushSave()).toBe(true);
  expect(storage.get(saveKey)).not.toContain('dataUrl');
});

it('syncs pictures separately once per slot, restores on another device and deletes discarded images', async () => {
  const game = new GameStateManager();
  await cloudSaveService.saveGame('slot', game.state, 0);
  storage.clear();
  const { state } = await cloudSaveService.loadGame('slot');
  expect(state.photography?.albumPhotos).toEqual([album]);
  expect(state.inventory.items).toContainEqual(expect.objectContaining({ photoData: bag }));
  writes.mockClear();
  state.inventory.items = [];
  await cloudSaveService.saveGame('slot', state, 0);
  expect(JSON.stringify(writes.mock.calls)).not.toContain('data:image');
  expect(JSON.stringify([...cloud.values()])).not.toContain(bag.dataUrl);
});

it('keeps only the image that failed to migrate inline when storage fills halfway', () => {
  setItem
    .mockImplementationOnce((key, value) => storage.set(key, value))
    .mockImplementationOnce(() => {
      throw new Error('quota');
    });
  new GameStateManager();
  expect(storage.get(saveKey)).not.toContain(bag.dataUrl);
  expect(storage.get(saveKey)).toContain(album.dataUrl);
  const reopened = new GameStateManager();
  expect(reopened.loadPhotographyState()?.albumPhotos).toEqual([album]);
  expect(storage.get(saveKey)).not.toContain('dataUrl');
});

it('opens an old cloud inventory with inline photos and no album', async () => {
  cloud.set('users/player/saves/old/data/inventory', {
    items: [{ itemId: 'photo', quantity: 1, photoData: bag }],
    tools: [],
  });
  const { state } = await cloudSaveService.loadGame('old');
  expect(state.inventory.items[0].photoData).toEqual(bag);
  expect(state.photography).toBeUndefined();
});
