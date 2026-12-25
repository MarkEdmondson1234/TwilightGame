/**
 * A signed-out player's game lives in one browser, which iOS may clear. The
 * card must appear only once there is something to lose, only when an account
 * can be made, and never at a player whose session is still being restored.
 */
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const firebase = vi.hoisted(() => ({
  ready: true as unknown,
  auth: { isLoading: false, isAuthenticated: false },
  listener: null as null | ((state: unknown) => void),
}));
vi.mock('../firebase/safe', () => ({
  safeInitializeFirebase: async () => firebase.ready,
  getAuthService: () => ({
    onAuthStateChange: (cb: (state: unknown) => void) => {
      firebase.listener = cb;
      cb(firebase.auth);
      return () => {};
    },
  }),
}));

import SaveReminder from '../components/SaveReminder';
import { TIMING } from '../constants';
import { SAVE_REMINDER_SNOOZE_KEY, useSaveReminder } from '../hooks/useSaveReminder';
import { eventBus, GameEvent } from '../utils/EventBus';

const stored = new Map<string, string>();
const milestone = (milestoneId: string) =>
  act(() => eventBus.emit(GameEvent.PLAYER_MILESTONE, { milestoneId }));
async function mount(enabled = true) {
  const { result } = renderHook(() => useSaveReminder(enabled));
  await act(async () => {});
  return result;
}

describe('useSaveReminder', () => {
  beforeEach(() => {
    stored.clear();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    });
    firebase.ready = true;
    firebase.auth = { isLoading: false, isAuthenticated: false };
  });

  it('asks a player with an old sign-in to sign in again, on any device', async () => {
    firebase.auth = { isLoading: false, isAuthenticated: true };
    const reminder = await mount(false);
    expect(reminder.current.showing).toBe(false);
    // The answer comes a moment after the sign-in itself.
    act(() => firebase.listener!({ ...firebase.auth, mustSignInAgain: true }));
    expect(reminder.current).toMatchObject({ showing: true, signInAgain: true });
    act(() => reminder.current.dismiss());
    expect(reminder.current.showing).toBe(false);
  });

  it('waits for a harvest or a cooked dish', async () => {
    const reminder = await mount();
    expect(reminder.current.showing).toBe(false);
    milestone('skiing');
    expect(reminder.current.showing).toBe(false);
    milestone('gardening');
    expect(reminder.current.showing).toBe(true);
  });

  it('stays away for signed-in players, restoring sessions, no Firebase, and desktop', async () => {
    firebase.auth = { isLoading: false, isAuthenticated: true };
    const signedIn = await mount();
    firebase.auth = { isLoading: true, isAuthenticated: false };
    const restoring = await mount();
    const desktop = await mount(false);
    firebase.ready = null;
    const offline = await mount();
    milestone('cooking');
    for (const reminder of [signedIn, restoring, desktop, offline])
      expect(reminder.current.showing).toBe(false);
  });

  it('goes away as soon as the player signs in', async () => {
    const reminder = await mount();
    milestone('gardening');
    act(() => firebase.listener?.({ isLoading: false, isAuthenticated: true }));
    expect(reminder.current.showing).toBe(false);
  });

  it('stays away for a few days after Later, then may ask again', async () => {
    const reminder = await mount();
    milestone('gardening');
    act(() => reminder.current.dismiss());
    milestone('gardening');
    expect(reminder.current.showing).toBe(false);
    const until = Number(stored.get(SAVE_REMINDER_SNOOZE_KEY));
    expect(until - Date.now()).toBeGreaterThan(TIMING.SAVE_REMINDER_SNOOZE_MS - 60_000);
    stored.set(SAVE_REMINDER_SNOOZE_KEY, String(Date.now() - 1));
    milestone('gardening');
    expect(reminder.current.showing).toBe(true);
  });
});

describe('SaveReminder', () => {
  it('warns that an existing account opens its own game', () => {
    const onOpenAccount = vi.fn();
    const onLater = vi.fn();
    render(<SaveReminder onOpenAccount={onOpenAccount} onLater={onLater} />);
    expect(screen.getByText(/opens the game saved there instead of this one/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Make an account' }));
    fireEvent.click(screen.getByRole('button', { name: 'Later' }));
    expect(onOpenAccount).toHaveBeenCalledTimes(1);
    expect(onLater).toHaveBeenCalledTimes(1);
  });
});
