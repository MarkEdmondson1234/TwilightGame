import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const cloud = vi.hoisted(() => ({
  ready: false,
  google: vi.fn().mockResolvedValue({}),
  prepare: vi.fn(),
  subscribe: vi.fn(),
}));
vi.mock('../firebase/safe', () => ({
  safeInitializeFirebase: cloud.prepare,
  getAuthService: () => ({
    onAuthStateChange: cloud.subscribe,
    getState: () => ({ user: null, isLoading: false, isAuthenticated: false, isAnonymous: false }),
    signInWithGoogle: cloud.google,
  }),
  getSyncManager: () => ({ onStateChange: () => () => {} }),
  // The shared-world readout under Account reads these on mount.
  getPresenceService: () => ({
    getStatus: () => ({ available: false, reason: 'signed-out', uid: null, room: null }),
    getStats: () => ({
      received: 0,
      dropped: 0,
      published: 0,
      publishFailed: 0,
      lastReceivedAt: 0,
      subscribers: 0,
    }),
  }),
  getCommunityGardenService: () => ({ isActive: () => false }),
}));
vi.mock('../services/anthropicClient', () => ({
  getStoredApiKey: () => null,
  isAIAvailable: () => false,
  setStoredApiKey: vi.fn(),
  clearStoredApiKey: vi.fn(),
  reinitializeClient: vi.fn(),
}));
vi.mock('../utils/AudioManager', () => ({
  audioManager: {
    isMusicMuted: () => false,
    isSfxMuted: () => false,
  },
}));
vi.mock('../utils/errorReporting', () => ({
  reportError: vi.fn(),
  canSendPlayerReports: () => false,
}));
import HelpBrowser from '../components/HelpBrowser';
import * as sunholo from '../firebase/sunholoAuth';

describe('mobile account access', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('VITE_SUNHOLO_AUTH_URL', '');
    cloud.ready = false;
    cloud.prepare.mockImplementation(async () => {
      cloud.ready = true;
      return {};
    });
    cloud.subscribe.mockImplementation((cb) => {
      cb({ user: null, isLoading: false, isAuthenticated: false, isAnonymous: false });
      return () => {};
    });
  });

  it('opens account directly, without the email form that could never work', () => {
    render(<HelpBrowser initialTab="account" onClose={() => {}} />);
    expect(screen.queryByRole('heading', { name: 'Character' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Password')).toBeNull();
    expect(screen.getByRole('button', { name: 'Play as Guest' })).toBeEnabled();
  });

  describe('after a mailed link opened in this browser', () => {
    const go = vi.fn();
    const open = async (state: object, hash = '#signIn') => {
      vi.stubEnv('VITE_SUNHOLO_AUTH_URL', 'https://sign-in.example');
      window.history.replaceState(null, '', '/TwilightGame/' + hash);
      vi.spyOn(sunholo, 'startSignIn').mockImplementation(go);
      cloud.subscribe.mockImplementation((cb) => {
        cb({ user: null, isLoading: false, ...state });
        return () => {};
      });
      render(<HelpBrowser initialTab="account" onClose={() => {}} />);
      await waitFor(() => expect(cloud.prepare).toHaveBeenCalled());
    };
    beforeEach(() => go.mockReset().mockReturnValue(new Promise(() => {})));
    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllEnvs();
      window.history.replaceState(null, '', '/');
    });

    it('goes on signing in to the game by itself, once', async () => {
      await open({});
      await waitFor(() => expect(go).toHaveBeenCalledWith({ justSignedIn: true }));
      expect(go).toHaveBeenCalledTimes(1);
      expect(window.location.hash).toBe('');
    });

    it('fills in the username from a personal link, and asks for the password', async () => {
      await open({}, '#signIn=mossy-otter');
      await waitFor(() => expect(go).toHaveBeenCalledWith({ name: 'mossy-otter' }));
      expect(window.location.hash).toBe('');
    });

    it('waits until it knows who is playing', async () => {
      await open({ isLoading: true });
      await screen.findByRole('button', { name: 'Sign in' });
      expect(go).not.toHaveBeenCalled();
    });

    it('leaves a player who is signed in already alone', async () => {
      await open({ user: { uid: 'ida', isAnonymous: false, displayName: 'Ida' } });
      await screen.findByText(/● Signed in/);
      expect(go).not.toHaveBeenCalled();
    });
  });

  it('offers Sunholo sign-in instead of Google once it is set up', () => {
    vi.stubEnv('VITE_SUNHOLO_AUTH_URL', 'https://sign-in.example');
    render(<HelpBrowser initialTab="account" onClose={() => {}} />);
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: /Google/ })).toBeNull();
    vi.unstubAllEnvs();
  });

  it('prepares the service before Google is tapped and resubscribes after loading', async () => {
    render(<HelpBrowser initialTab="account" onClose={() => {}} />);
    const google = await screen.findByRole('button', { name: 'Sign in with Google' });
    await waitFor(() => expect(google).toBeEnabled());
    expect(cloud.subscribe.mock.calls.length).toBeGreaterThanOrEqual(2);
    const preparations = cloud.prepare.mock.calls.length;
    fireEvent.click(google);
    expect(cloud.google).toHaveBeenCalledTimes(1);
    expect(cloud.prepare).toHaveBeenCalledTimes(preparations);
  });

  it('shows a recoverable Google failure', async () => {
    cloud.google.mockRejectedValueOnce(
      new Error('Google sign-in could not complete. Please try again.')
    );
    render(<HelpBrowser initialTab="account" onClose={() => {}} />);
    const google = await screen.findByRole('button', { name: 'Sign in with Google' });
    await waitFor(() => expect(google).toBeEnabled());
    fireEvent.click(google);
    expect(await screen.findByRole('alert')).toHaveTextContent('Google sign-in could not complete');
    expect(google).toBeEnabled();
  });
});
