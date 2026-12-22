/**
 * Signing in on a second device downloads the cloud save. The managers copied
 * the old save at startup and write their copy back on the next change (and on
 * unload), so without a restart one picked-up item replaced the whole
 * downloaded bag — and that was then uploaded.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  authCallback: null as null | ((s: unknown) => void),
  isLoading: false,
  cloudTime: 0,
  cloudSave: null as unknown,
  upload: vi.fn(async () => {}),
}));

vi.mock('firebase/firestore', () => ({
  doc: vi.fn(),
  getDoc: vi.fn(async () => ({
    exists: () => mocks.cloudTime > 0,
    data: () => ({ lastCloudSync: mocks.cloudTime }),
  })),
  setDoc: vi.fn(async () => {}),
  serverTimestamp: vi.fn(),
}));
vi.mock('../firebase/config', () => ({
  getFirebaseDb: () => ({}),
  isFirebaseInitialized: () => true,
}));
vi.mock('../firebase/authService', () => ({
  authService: {
    onAuthStateChange: (cb: (s: unknown) => void) => {
      mocks.authCallback = cb;
      return () => {};
    },
    getState: () => ({ isLoading: mocks.isLoading }),
    isAuthenticated: () => !mocks.isLoading,
    getUserId: () => (mocks.isLoading ? null : 'me'),
  },
}));
vi.mock('../firebase/cloudSaveService', () => ({
  cloudSaveService: { loadGame: async () => mocks.cloudSave, saveGame: mocks.upload },
}));
vi.mock('../services/diaryService', () => ({ syncDiaryFromFirestore: async () => {} }));

const HOUR = 3_600_000;

/** tests/setup.ts stubs localStorage with one that stores nothing; this is about what survives. */
function realStorage(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, String(value)),
    removeItem: (key) => void data.delete(key),
    clear: () => data.clear(),
    key: (index) => [...data.keys()][index] ?? null,
    get length() {
      return data.size;
    },
  };
}
const storedItems = () =>
  JSON.parse(localStorage.getItem('twilight_game_state') ?? '{}').inventory?.items;

/** The current page's unload listeners. A real reload takes them away with the page. */
let pageListeners: [string, EventListenerOrEventListenerObject][] = [];

/** A fresh page: new singletons over whatever storage already holds. */
async function boot() {
  vi.resetModules();
  for (const [type, listener] of pageListeners) window.removeEventListener(type, listener);
  pageListeners = [];
  const add = window.addEventListener.bind(window);
  vi.spyOn(window, 'addEventListener').mockImplementation(
    (type: string, listener: EventListenerOrEventListenerObject) => {
      pageListeners.push([type, listener]);
      add(type, listener);
    }
  );
  const reload = vi.fn();
  vi.stubGlobal('location', { ...window.location, reload });
  const { gameState } = await import('../GameState');
  const { inventoryManager } = await import('../utils/inventoryManager');
  const { syncManager } = await import('../firebase/syncManager');
  const saved = gameState.loadInventory();
  inventoryManager.loadInventory(saved.items, saved.tools);
  syncManager.initialize();
  const signIn = async () => {
    mocks.authCallback?.({ isAuthenticated: true, isLoading: false });
    await vi.waitFor(() => expect(syncManager.getState().status).not.toBe('syncing'));
    await new Promise((r) => setTimeout(r, 0));
  };
  return { gameState, inventoryManager, syncManager, reload, signIn };
}

describe('downloading a cloud save', () => {
  beforeEach(async () => {
    vi.stubGlobal('localStorage', realStorage());
    vi.stubGlobal('sessionStorage', realStorage());
    mocks.isLoading = false;
    mocks.upload.mockClear();
    const { gameState } = await boot();
    mocks.cloudSave = {
      ...structuredClone(gameState.getFullState()),
      inventory: { items: [{ itemId: 'crop_potato', quantity: 40 }], tools: [] },
    };
    localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('restarts on the downloaded save, and nothing left in memory can overwrite it', async () => {
    mocks.cloudTime = Date.now();
    const game = await boot();
    await game.signIn();
    expect(game.reload).toHaveBeenCalledTimes(1);

    // What the dying page still does: managers save, unload handlers flush.
    game.inventoryManager.addItem('crop_tomato', 1);
    window.dispatchEvent(new Event('beforeunload'));
    window.dispatchEvent(new Event('pagehide'));
    await game.syncManager.uploadToCloud();
    expect(storedItems()).toEqual([{ itemId: 'crop_potato', quantity: 40 }]);
    expect(mocks.upload).not.toHaveBeenCalled();

    const next = await boot();
    expect(next.inventoryManager.getQuantity('crop_potato')).toBe(40);
  });

  it('does not reload again when the uploading device’s clock runs fast', async () => {
    mocks.cloudTime = Date.now() + HOUR;
    await (await boot()).signIn();
    const next = await boot();
    next.inventoryManager.addItem('crop_tomato', 1);
    await next.signIn();
    expect(next.reload).not.toHaveBeenCalled();
    expect(next.inventoryManager.getQuantity('crop_tomato')).toBe(1);
    expect(mocks.upload).toHaveBeenCalled();
  });

  it('does not reload if the downloaded save could not be stored', async () => {
    mocks.cloudTime = Date.now();
    const game = await boot();
    vi.spyOn(game.gameState, 'flushSave').mockReturnValue(false);
    await game.signIn();
    expect(game.reload).not.toHaveBeenCalled();
    expect(localStorage.getItem('twilight_applied_cloud_save')).toBeNull();
  });

  it('does not mark a save as signed-out play while the session is still being restored', async () => {
    localStorage.setItem('twilight_last_save_owner', 'me');
    mocks.isLoading = true;
    const { gameState } = await boot();
    gameState.flushSave();
    expect(localStorage.getItem('twilight_last_save_owner')).toBe('me');
  });
});
