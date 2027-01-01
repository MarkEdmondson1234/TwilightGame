/**
 * Two devices, one account, one cloud. Every test here is a way progress was
 * lost: a stale device uploading over a newer game, a downloaded save being
 * overwritten by the managers' old copy, quests staying behind in one browser.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { realStorage } from './helpers/realStorage';

type Meta = { lastCloudSync: number; deviceId: string };
const cloud = vi.hoisted(() => ({
  meta: null as null | { lastCloudSync: number; deviceId: string },
  save: null as null | { state: never; progress?: Record<string, string> },
  readFails: false,
  writing: null as null | Promise<void>,
  watchers: new Set<(meta: unknown) => void>(),
  loading: false,
  uid: 'me',
}));

vi.mock('firebase/firestore', () => ({
  doc: vi.fn(),
  getDoc: vi.fn(async () => {
    if (cloud.readFails) throw new Error('unavailable');
    return { exists: () => !!cloud.meta, data: () => cloud.meta };
  }),
  onSnapshot: vi.fn((_ref: unknown, cb: (snap: unknown) => void) => {
    const watcher = (meta: unknown) => cb({ data: () => meta });
    cloud.watchers.add(watcher);
    return () => cloud.watchers.delete(watcher);
  }),
}));
vi.mock('../firebase/config', () => ({
  getFirebaseDb: () => ({}),
  isFirebaseInitialized: () => true,
}));
const authListeners = vi.hoisted(() => ({ current: null as null | ((s: unknown) => void) }));
vi.mock('../firebase/authService', () => ({
  authService: {
    onAuthStateChange: (cb: (s: unknown) => void) => {
      authListeners.current = cb;
      return () => {};
    },
    getState: () => ({ isLoading: cloud.loading }),
    isAuthenticated: () => !cloud.loading,
    getUserId: () => (cloud.loading ? null : cloud.uid),
  },
}));
vi.mock('../firebase/cloudSaveService', async () => ({
  cloudSaveService: {
    loadGame: async () => structuredClone(cloud.save),
    saveGame: async (_slot: string, state: never, _time: number, meta: Meta) => {
      await cloud.writing;
      const { collectProgress } = await import('../utils/localProgress');
      cloud.save = structuredClone({ state, progress: collectProgress() });
      cloud.meta = { ...meta };
      cloud.watchers.forEach((watcher) => watcher(cloud.meta));
    },
  },
}));
vi.mock('../services/diaryService', () => ({ syncDiaryFromFirestore: async () => {} }));

const CHAINS = 'twilight_event_chains';
const quests = (progress: object) => JSON.stringify(progress);
const stage = (day: number, completed = false) => ({ stageEnteredDay: day, completed });
const cloudItems = () =>
  (
    cloud.save?.state as unknown as { inventory: { items: { itemId: string }[] } }
  ).inventory.items.map((item) => item.itemId);

/** A device keeps its storage between page loads. */
class Device {
  storage = realStorage();
  tab = realStorage();
}

/** A closed page's timers stop; an old module's would write into the next device. */
let stopOldPage = () => {};
let pageListeners: [EventTarget, string, EventListenerOrEventListenerObject][] = [];

/** Open the game on a device: new singletons over that device's storage. */
async function open(device: Device) {
  stopOldPage();
  vi.resetModules();
  for (const [target, type, fn] of pageListeners) target.removeEventListener(type, fn, true);
  for (const [target, type, fn] of pageListeners) target.removeEventListener(type, fn);
  pageListeners = [];
  cloud.watchers.clear();
  vi.restoreAllMocks();
  for (const target of [window, document]) {
    const add = target.addEventListener.bind(target);
    vi.spyOn(target, 'addEventListener').mockImplementation(((
      type: string,
      fn: EventListenerOrEventListenerObject,
      options?: boolean
    ) => {
      pageListeners.push([target, type, fn]);
      add(type, fn, options);
    }) as never);
  }
  vi.stubGlobal('localStorage', device.storage);
  vi.stubGlobal('sessionStorage', device.tab);
  const reload = vi.fn();
  vi.stubGlobal('location', { ...window.location, reload });

  const { gameState } = await import('../GameState');
  const { inventoryManager } = await import('../utils/inventoryManager');
  const { syncManager } = await import('../firebase/syncManager');
  const { startPlayTracking } = await import('../utils/playActivity');
  const { writeProgress } = await import('../utils/localProgress');
  stopOldPage = () => {
    // Not by replacing flushSave: restoreAllMocks() would put a mocked one back,
    // and this page's save timer would land on the next test's device.
    Object.assign(gameState, { savesFrozen: true });
    syncManager.destroy();
  };
  const saved = gameState.loadInventory();
  inventoryManager.loadInventory(saved.items, saved.tools);
  syncManager.initialize();
  gameState.flushSave(); // Starting up writes a save before anyone touches anything.

  const signIn = async () => {
    authListeners.current?.({ isAuthenticated: true, isLoading: false });
    await vi.waitFor(() => {
      if (!reload.mock.calls.length) expect(syncManager.getState().status).not.toBe('syncing');
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  /** Tap in the world and pick something up. */
  const play = (itemId: string) => {
    startPlayTracking();
    window.dispatchEvent(new Event('pointerdown'));
    inventoryManager.addItem(itemId, 1);
    gameState.flushSave();
  };
  return { gameState, inventoryManager, syncManager, writeProgress, reload, signIn, play };
}

/** Every field: a character with gaps is not recognised when the game next opens. */
const newCharacter = {
  characterId: 'character1',
  name: 'Nomi',
  ...Object.fromEntries(
    'skin hairStyle hairColor eyeColor clothesStyle clothesColor shoesStyle shoesColor glasses weapon'
      .split(' ')
      .map((field) => [field, 'a'])
  ),
} as never;

/** A laptop and a tablet that both hold the same synced game. */
async function twoSyncedDevices() {
  const laptop = new Device();
  const tablet = new Device();
  let game = await open(laptop);
  game.gameState.selectCharacter(newCharacter);
  game.play('crop_potato');
  await game.signIn();
  game = await open(tablet);
  await game.signIn();
  expect(game.reload).toHaveBeenCalledTimes(1);
  game = await open(tablet);
  await game.signIn();
  expect(game.inventoryManager.getQuantity('crop_potato')).toBe(1);
  return { laptop, tablet };
}

describe('one account on two devices', () => {
  beforeEach(() => {
    Object.assign(cloud, {
      meta: null,
      save: null,
      readFails: false,
      writing: null,
      loading: false,
      uid: 'me',
    });
  });
  afterEach(() => {
    stopOldPage();
    stopOldPage = () => {};
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('opening a stale device takes the newer game instead of uploading over it', async () => {
    const { laptop, tablet } = await twoSyncedDevices();
    const onTablet = await open(tablet);
    await onTablet.signIn();
    onTablet.play('crop_tomato');
    await onTablet.syncManager.syncNow();

    let onLaptop = await open(laptop);
    await onLaptop.signIn();
    expect(onLaptop.reload).toHaveBeenCalledTimes(1);
    expect(cloudItems()).toContain('crop_tomato');

    // What the dying page still does must not reach the new save.
    onLaptop.inventoryManager.addItem('crop_carrot', 1);
    onLaptop.writeProgress(CHAINS, quests({ stale: stage(1) }));
    window.dispatchEvent(new Event('beforeunload'));
    window.dispatchEvent(new Event('pagehide'));
    onLaptop = await open(laptop);
    expect(onLaptop.inventoryManager.getQuantity('crop_tomato')).toBe(1);
    expect(onLaptop.inventoryManager.getQuantity('crop_carrot')).toBe(0);
    expect(laptop.storage.getItem(CHAINS)).toBeNull();
  });

  it('a device left open stops uploading once another device saves, and asks', async () => {
    const { laptop } = await twoSyncedDevices();
    const onLaptop = await open(laptop);
    await onLaptop.signIn();
    onLaptop.play('crop_carrot');
    // The tablet saves.
    cloud.meta = { lastCloudSync: cloud.meta!.lastCloudSync + 1000, deviceId: 'tablet' };
    cloud.watchers.forEach((watcher) => watcher(cloud.meta));

    expect(onLaptop.syncManager.getState().conflict).toEqual({
      cloudSavedAt: cloud.meta.lastCloudSync,
    });
    await onLaptop.syncManager.uploadToCloud();
    await expect(onLaptop.syncManager.syncNow()).rejects.toThrow(/Choose which game/);
    expect(cloudItems()).not.toContain('crop_carrot');

    await onLaptop.syncManager.resolveConflict('local');
    expect(cloudItems()).toContain('crop_carrot');
    expect(onLaptop.syncManager.getState().conflict).toBeNull();
  });

  describe('a game played without ever choosing a character', () => {
    /** Uploaded from a laptop, then opened on a tablet that reloads onto it. */
    async function onTheTablet() {
      let page = await open(new Device());
      page.play('crop_potato');
      await page.signIn();
      await page.syncManager.syncNow();
      const tablet = new Device();
      page = await open(tablet);
      await page.signIn();
      expect(page.reload).toHaveBeenCalledTimes(1);
      return tablet;
    }

    it('opens after the download and keeps saving', async () => {
      const tablet = await onTheTablet();
      let page = await open(tablet);
      await page.signIn();
      expect(page.syncManager.getState().error).toBeNull();
      page.play('crop_carrot');
      page = await open(tablet); // Closed before it could upload.
      await page.signIn();
      expect(page.reload).not.toHaveBeenCalled();
      expect(cloudItems()).toEqual(expect.arrayContaining(['crop_potato', 'crop_carrot']));
    });

    it('is not handed to the next new account on the device', async () => {
      const tablet = await onTheTablet();
      const page = await open(tablet);
      await page.signIn();
      cloud.loading = true;
      authListeners.current?.({ isAuthenticated: false, isLoading: false });
      Object.assign(cloud, { loading: false, uid: null });
      page.gameState.flushSave(); // Saving while signed out must keep the owner's name on it.
      Object.assign(cloud, { uid: 'sister', meta: null, save: null });
      await page.signIn();
      expect(page.reload).toHaveBeenCalledTimes(1);
      expect((await open(tablet)).inventoryManager.getQuantity('crop_potato')).toBe(0);
    });

    it('comes back from the cloud when the copy on the device is lost', async () => {
      const tablet = await onTheTablet();
      const page = await open(tablet);
      await page.signIn();
      page.play('crop_carrot');
      stopOldPage();
      tablet.storage.setItem('twilight_game_state', '{broken');
      tablet.tab = realStorage();
      const reopened = await open(tablet);
      await reopened.signIn();
      expect(reopened.reload).toHaveBeenCalledTimes(1);
      expect(cloudItems()).toContain('crop_potato');
    });
  });

  it.each(['me', 'sister'])(
    'keeps a legacy private album only for its owner when %s signs in',
    async (uid) => {
      const { laptop, tablet } = await twoSyncedDevices();
      const photo = {
        id: 'photo_1',
        dataUrl: 'data:image/jpeg;base64,AAAA',
        photoName: 'Tea',
        takenAt: 1,
        exposureNumber: 1,
      };
      const local = await open(laptop);
      local.gameState.savePhotographyState({ albumPhotos: [photo] });
      local.gameState.flushSave();
      const other = await open(tablet);
      await other.signIn();
      other.play('crop_carrot');
      await other.syncManager.syncNow();
      // A pre-album cloud save contains no photography field at all.
      delete (cloud.save!.state as { photography?: unknown }).photography;
      cloud.uid = uid;
      const returning = await open(laptop);
      await returning.signIn();
      expect(returning.reload).toHaveBeenCalledOnce();
      const reopened = await open(laptop);
      expect(reopened.gameState.loadPhotographyState()?.albumPhotos ?? []).toEqual(
        uid === 'me' ? [photo] : []
      );
    }
  );

  it('lets a player sign out and in again in the tab that downloaded their game', async () => {
    const { tablet } = await twoSyncedDevices();
    const page = await open(tablet);
    await page.signIn();
    cloud.loading = true;
    authListeners.current?.({ isAuthenticated: false, isLoading: false });
    cloud.loading = false;
    await page.signIn();
    expect(page.syncManager.getState().error).toBeNull();
    expect(page.reload).toHaveBeenCalledTimes(1);
  });

  it('asks when both were played, and can take the other game', async () => {
    const { laptop, tablet } = await twoSyncedDevices();
    // Played on the laptop, but closed before it could upload.
    let onLaptop = await open(laptop);
    await onLaptop.signIn();
    onLaptop.play('crop_carrot');
    const onTablet = await open(tablet);
    await onTablet.signIn();
    onTablet.play('crop_tomato');
    await onTablet.syncManager.syncNow();

    onLaptop = await open(laptop);
    await onLaptop.signIn();
    expect(onLaptop.syncManager.getState().conflict).not.toBeNull();
    expect(onLaptop.reload).not.toHaveBeenCalled();
    await onLaptop.syncManager.resolveConflict('cloud');
    expect(onLaptop.reload).toHaveBeenCalledTimes(1);
    onLaptop = await open(laptop);
    await onLaptop.signIn();
    expect(onLaptop.syncManager.getState().conflict).toBeNull();
    expect(onLaptop.inventoryManager.getQuantity('crop_tomato')).toBe(1);
    expect(onLaptop.inventoryManager.getQuantity('crop_carrot')).toBe(0);
  });

  it('uploads nothing until it has managed to check the cloud save', async () => {
    const { laptop } = await twoSyncedDevices();
    cloud.readFails = true;
    const onLaptop = await open(laptop);
    await onLaptop.signIn();
    onLaptop.play('crop_carrot');
    await onLaptop.syncManager.uploadToCloud();
    expect(cloudItems()).not.toContain('crop_carrot');
    expect(onLaptop.syncManager.getState().status).toBe('error');

    cloud.readFails = false;
    await onLaptop.syncManager.syncNow();
    expect(cloudItems()).toContain('crop_carrot');
  });

  it('is not fooled by a device whose clock runs fast', async () => {
    const { laptop } = await twoSyncedDevices();
    cloud.meta = { lastCloudSync: Date.now() + 3_600_000, deviceId: 'fast tablet' };
    let onLaptop = await open(laptop);
    await onLaptop.signIn();
    expect(onLaptop.reload).toHaveBeenCalledTimes(1);
    onLaptop = await open(laptop);
    onLaptop.play('crop_carrot');
    await onLaptop.signIn();
    expect(onLaptop.reload).not.toHaveBeenCalled();
    expect(cloudItems()).toContain('crop_carrot');
    expect(cloud.meta.lastCloudSync).toBeGreaterThan(Date.now() + 3_500_000);
  });

  it('does not reload if the downloaded save could not be stored', async () => {
    const { laptop } = await twoSyncedDevices();
    cloud.meta = { lastCloudSync: cloud.meta!.lastCloudSync + 1, deviceId: 'tablet' };
    const onLaptop = await open(laptop);
    vi.spyOn(onLaptop.gameState, 'flushSave').mockReturnValue(false);
    await onLaptop.signIn();
    expect(onLaptop.reload).not.toHaveBeenCalled();
    expect(onLaptop.syncManager.getState().status).toBe('error');
    await onLaptop.syncManager.uploadToCloud();
    expect(cloud.meta.deviceId).toBe('tablet');
  });

  it('does not tag a save as signed-out play while the session is being restored', async () => {
    const { laptop } = await twoSyncedDevices();
    cloud.loading = true;
    await open(laptop);
    expect(laptop.storage.getItem('twilight_last_save_owner')).toBe('me');
  });

  it('carries quests to the other device, joining both sides the first time', async () => {
    const { laptop, tablet } = await twoSyncedDevices();
    tablet.storage.removeItem('twilight_progress_exchanged');
    tablet.storage.setItem(CHAINS, quests({ fox: stage(9, true), ghost: stage(2) }));
    let onLaptop = await open(laptop);
    await onLaptop.signIn();
    onLaptop.play('crop_carrot');
    onLaptop.writeProgress(CHAINS, quests({ fox: stage(3), ghost: stage(5) }));
    onLaptop.writeProgress('gq_has_met', '1');
    await onLaptop.syncManager.syncNow();

    await (await open(tablet)).signIn();
    expect(JSON.parse(tablet.storage.getItem(CHAINS)!)).toEqual({
      fox: stage(9, true),
      ghost: stage(5),
    });
    expect(tablet.storage.getItem('gq_has_met')).toBe('1');

    // From then on it is one save: a quest reset elsewhere is reset here.
    onLaptop = await open(laptop);
    await onLaptop.signIn();
    onLaptop.play('crop_carrot');
    onLaptop.writeProgress(CHAINS, quests({ ghost: stage(6) }));
    await onLaptop.syncManager.syncNow();
    await (await open(tablet)).signIn();
    expect(JSON.parse(tablet.storage.getItem(CHAINS)!)).toEqual({ ghost: stage(6) });
  });

  it('does not sign out while a save is still on its way', async () => {
    const page = await open(new Device());
    page.gameState.selectCharacter(newCharacter);
    await page.signIn();
    page.play('crop_potato');
    let arrive = () => {};
    cloud.writing = new Promise((resolve) => (arrive = resolve));
    const saving = page.syncManager.syncNow();
    let signedOut = false;
    const leaving = page.syncManager.syncBeforeSignOut().then(() => (signedOut = true));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(signedOut).toBe(false);
    arrive();
    await Promise.all([saving, leaving]);
    expect(cloudItems()).toContain('crop_potato');
  });

  it('says so when the game has not reached the cloud by sign-out', async () => {
    const page = await open(new Device());
    page.gameState.selectCharacter(newCharacter);
    await page.signIn();
    page.play('crop_potato');
    cloud.writing = new Promise(() => {}); // No internet: the write never lands
    vi.useFakeTimers();
    try {
      const leaving = page.syncManager.syncBeforeSignOut();
      await vi.advanceTimersByTimeAsync(15_000);
      expect(await leaving).toBe(false);
    } finally {
      vi.useRealTimers();
      cloud.writing = null;
    }
  });

  it('starts a second child fresh after the first signs out of a shared tablet', async () => {
    const tablet = new Device();
    let page = await open(tablet);
    page.gameState.selectCharacter(newCharacter);
    page.play('crop_potato');
    await page.signIn();
    authListeners.current?.({ isAuthenticated: false, isLoading: false });
    const firstChild = { save: cloud.save, meta: cloud.meta };

    cloud.uid = 'sibling';
    Object.assign(cloud, { save: null, meta: null });
    page = await open(tablet);
    await page.signIn();
    expect(page.reload).toHaveBeenCalledTimes(1);
    expect(cloud.save).toBeNull();
    expect(page.gameState.hasSelectedCharacter()).toBe(false);

    // And the first child still has theirs.
    Object.assign(cloud, { uid: 'me', ...firstChild });
    page = await open(tablet);
    await page.signIn();
    page = await open(tablet);
    expect(page.inventoryManager.hasItem('crop_potato', 1)).toBe(true);
  });

  it('keeps each account’s quests apart on a shared device', async () => {
    const { laptop } = await twoSyncedDevices();
    laptop.storage.setItem(CHAINS, quests({ fox: stage(4) }));
    const mine = structuredClone({ meta: cloud.meta, save: cloud.save });
    delete mine.save!.progress; // Last uploaded before quests were part of the save

    Object.assign(cloud, { uid: 'sister', meta: null, save: null });
    let game = await open(laptop);
    await game.signIn();
    expect(game.reload).toHaveBeenCalledTimes(1);
    expect(laptop.storage.getItem(CHAINS)).toBeNull();

    Object.assign(cloud, { uid: 'me', ...mine });
    game = await open(laptop);
    await game.signIn();
    expect(JSON.parse(laptop.storage.getItem(CHAINS)!)).toEqual({ fox: stage(4) });
  });
});
