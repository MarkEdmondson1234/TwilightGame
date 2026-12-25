/**
 * @vitest-environment node
 *
 * "I can see her but she can't see me", from the side of the player nobody sees.
 *
 *  1. A game with no character chosen published nothing at all.
 *  2. Joining a room waits on the server. Walking through a second door in that
 *     time left the player publishing to, or listening in, a room they had left.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const rtdb = vi.hoisted(() => ({
  /** Replies the server has not sent yet */
  pending: [] as Array<() => void>,
  listening: [] as string[],
  /** Writes in the order they were sent */
  sent: [] as string[],
}));

vi.mock('firebase/database', () => {
  const send = (what: string) => {
    rtdb.sent.push(what);
    return new Promise<void>((resolve) => rtdb.pending.push(resolve));
  };
  return {
    ref: (_db: unknown, path: string) => path,
    set: async (path: string) => void rtdb.sent.push(`set ${path}`),
    remove: (path: string) => send(`remove ${path}`),
    onDisconnect: (path: string) => ({
      remove: () => send(`arm ${path}`),
      cancel: () => send(`cancel ${path}`),
    }),
    onChildAdded: (path: string) => {
      rtdb.listening.push(path);
      return () => rtdb.listening.splice(rtdb.listening.indexOf(path), 1);
    },
    onChildChanged: () => () => {},
    onChildRemoved: () => () => {},
    onValue: () => () => {},
    serverTimestamp: () => 0,
  };
});
vi.mock('../firebase/realtimeConfig', () => ({
  getRealtimeDb: () => ({}),
  isRealtimeConfigured: () => true,
}));
vi.mock('../firebase/config', () => ({ isFirebaseInitialized: () => true }));
vi.mock('../firebase/guestAccess', () => ({ isLookingOnly: () => false }));
vi.mock('../firebase/authService', () => ({
  authService: {
    getUserId: () => 'me',
    isAuthenticated: () => true,
    onBeforeSignOut: () => () => {},
  },
}));
vi.mock('../utils/errorReporting', () => ({
  reportError: vi.fn(),
  reportErrorOnce: vi.fn(),
  reportMessageOnce: vi.fn(),
}));

import { getLocalAppearance } from '../multiplayer/localAppearance';
import { encodePresence } from '../multiplayer/wire';
import { DEFAULT_CHARACTER } from '../utils/characterSprites';
import { Direction } from '../types';

const STANDING = {
  position: { x: 1, y: 1 },
  direction: Direction.Down,
  sizeTier: 0,
  fairyForm: false,
  emote: null,
};

const turn = () => new Promise((resolve) => setTimeout(resolve, 0));
async function serverReplies(): Promise<void> {
  for (let i = 0; i < 10; i++) {
    rtdb.pending.splice(0).forEach((reply) => reply());
    await turn();
  }
}

describe('a player who never chose a character', () => {
  it('is still shown to others, as the default character', () => {
    const wire = encodePresence({ ...getLocalAppearance(null), ...STANDING });
    expect(wire.n).toBe('Traveller');
    expect(wire.c).toBe(DEFAULT_CHARACTER.characterId);
  });

  it('is shown as themselves once they have', () => {
    const chosen = { ...DEFAULT_CHARACTER, name: 'Robin', characterId: 'character2' };
    expect(getLocalAppearance(chosen)).toMatchObject({ name: 'Robin', characterId: 'character2' });
  });
});

describe('changing maps before the server has answered', () => {
  beforeEach(() => {
    rtdb.pending.length = rtdb.listening.length = rtdb.sent.length = 0;
    vi.resetModules();
  });

  async function walk(...maps: string[]) {
    const { presenceService } = await import('../firebase/presenceService');
    await Promise.all([presenceService.enterRoom(maps[0]), serverReplies()]);
    for (const map of maps.slice(1)) {
      void presenceService.enterRoom(map);
      await turn();
    }
    await serverReplies();
    await presenceService.publish({ ...getLocalAppearance(null), ...STANDING });
    return presenceService;
  }

  it.each([
    [['home_upstairs', 'mums_kitchen']],
    [['home_upstairs', 'mums_kitchen', 'village']],
    [['home_upstairs', 'mums_kitchen', 'village', 'orchard']],
  ])('is seen and sees others only on the last map of %j', async (maps) => {
    const last = maps[maps.length - 1];
    const presence = await walk(...maps);
    expect(presence.getCurrentRoom()).toBe(last);
    expect(rtdb.listening).toEqual([`presence/${last}`]);
    expect(rtdb.sent.at(-1)).toBe(`set presence/${last}/me`);
  });

  it('does not listen in a room left while still joining it', async () => {
    const { presenceService } = await import('../firebase/presenceService');
    void presenceService.enterRoom('village');
    await turn();
    void presenceService.enterRoom('mums_kitchen');
    await turn();
    await serverReplies();
    expect(rtdb.listening).toEqual(['presence/mums_kitchen']);
  });

  it('keeps the new record of a player who turns straight back', async () => {
    await walk('village', 'mums_kitchen', 'village');
    const removed = rtdb.sent.lastIndexOf('remove presence/village/me');
    expect(removed).toBeGreaterThan(-1);
    expect(removed).toBeLessThan(rtdb.sent.lastIndexOf('arm presence/village/me'));
  });

  it('stays out once told to leave', async () => {
    const { presenceService } = await import('../firebase/presenceService');
    void presenceService.enterRoom('village');
    await turn();
    void presenceService.leaveRoom();
    await serverReplies();
    expect(presenceService.getCurrentRoom()).toBeNull();
    expect(rtdb.listening).toEqual([]);
  });
});
