/** @vitest-environment jsdom */
import { expect, it, vi } from 'vitest';
import * as firebase from '../firebase/safe';
import * as signIn from '../firebase/sunholoAuth';
import { globalEventManager } from '../utils/GlobalEventManager';
import { initializeMaps } from '../maps';
import { audioManager } from '../utils/AudioManager';
import * as assets from '../utils/assetPreloader';
import { initializeGameAssets } from '../utils/gameInitializer';

it.each([false, true])(
  'only waits for Firebase on a sign-in return (returning=%s)',
  async (returning) => {
    let finish!: () => void;
    const pending = new Promise<null>((resolve) => {
      finish = () => resolve(null);
    });
    const initialise = vi.spyOn(firebase, 'safeInitializeFirebase').mockReturnValue(pending);
    vi.spyOn(signIn, 'isReturningFromSignIn').mockReturnValue(returning);
    // A slow event refresh must not hold up the map, even on a sign-in return.
    const events = vi.spyOn(globalEventManager, 'initialise').mockReturnValue(new Promise(() => {}));
    vi.spyOn(audioManager, 'initialise').mockResolvedValue();
    vi.spyOn(audioManager, 'loadBatch').mockResolvedValue();
    const preload = vi.spyOn(assets, 'preloadAllAssets').mockResolvedValue();
    const ready = vi.fn();
    try {
      initializeMaps();
      const boot = initializeGameAssets('village', ready);
      await vi.waitFor(() => expect(initialise).toHaveBeenCalled());
      if (returning) {
        await vi.dynamicImportSettled();
        expect(preload).not.toHaveBeenCalled();
      } else {
        await boot;
        expect(ready).toHaveBeenCalledWith(true);
      }
      expect(events).not.toHaveBeenCalled();
      finish();
      await boot;
      expect(ready).toHaveBeenCalledWith(true);
      await vi.waitFor(() => expect(events).toHaveBeenCalledOnce());
    } finally {
      finish();
      vi.restoreAllMocks();
    }
  }
);
