/** @vitest-environment node */
/**
 * The two shared festivals listen for what friends have given. The game is running
 * before the player is signed in, and signing out ends a listener for good, so
 * both must start listening again by themselves. When they did not, a player was
 * never told that a friend had already given a villager their Yule gift.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fake = vi.hoisted(() => ({
  signedIn: false,
  listeners: [] as Array<{ path: string; fail: (error: Error) => void }>,
  reportError: vi.fn(),
}));
vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...path: string[]) => path.join('/'),
  onSnapshot: (path: string, _next: unknown, fail: (error: Error) => void) => {
    fake.listeners.push({ path, fail });
    return () => {};
  },
  setDoc: vi.fn(),
  arrayUnion: vi.fn(),
}));
vi.mock('../firebase/config', () => ({
  getFirebaseDb: () => ({}),
  isFirebaseInitialized: () => true,
}));
vi.mock('../firebase/authService', () => ({
  authService: { isAuthenticated: () => fake.signedIn },
}));
vi.mock('../utils/errorReporting', async (original) => ({
  ...(await original<object>()),
  reportError: fake.reportError,
}));
vi.mock('../firebase/safe', async (original) => ({
  ...(await original<object>()),
  getYuleCelebrationService: () => yuleCelebrationService,
  getHarvestFeastService: () => harvestFeastService,
}));

import { harvestFeastService } from '../firebase/harvestFeastService';
import { yuleCelebrationService } from '../firebase/yuleCelebrationService';
import { harvestFeastManager } from '../utils/HarvestFeastManager';
import { Season, TimeManager } from '../utils/TimeManager';
import { yuleCelebrationManager } from '../utils/YuleCelebrationManager';

describe.each([
  ['yuleCelebration', yuleCelebrationManager, yuleCelebrationService],
  ['harvestFeast', harvestFeastManager, harvestFeastService],
])('%s', (name, manager, service) => {
  const listening = () => fake.listeners.filter(({ path }) => path.includes(name));

  beforeEach(() => {
    manager.dispose();
    service.destroy();
    fake.listeners.length = 0;
    fake.signedIn = false;
    fake.reportError.mockClear();
    TimeManager.setTimeOverride({ season: Season.SPRING, day: 3, hour: 9, year: 777_030 });
  });

  it('listens once the player signs in, and only once', () => {
    manager.check();
    expect(listening()).toHaveLength(0);
    fake.signedIn = true;
    manager.check();
    manager.check();
    expect(listening()).toHaveLength(1);
  });

  it('listens again after a sign-out, without reporting the sign-out as a fault', () => {
    fake.signedIn = true;
    manager.check();
    fake.signedIn = false;
    listening()[0].fail(new Error('Missing or insufficient permissions.'));
    manager.check();
    expect(fake.reportError).not.toHaveBeenCalled();
    fake.signedIn = true;
    manager.check();
    expect(listening()).toHaveLength(2);
  });

  it('reports a refusal while signed in, and does not keep asking', () => {
    fake.signedIn = true;
    manager.check();
    listening()[0].fail(new Error('Missing or insufficient permissions.'));
    manager.check();
    expect(fake.reportError).toHaveBeenCalledTimes(1);
    expect(listening()).toHaveLength(1);
  });
});
