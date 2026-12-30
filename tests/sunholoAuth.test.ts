/**
 * Coming back from the sign-in service. The page must swap its ticket once,
 * leave nothing in the address bar, and start the game whatever goes wrong.
 */
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { finishSignIn, startSignIn, sunholoAuthUrl, signInError } from '../firebase/sunholoAuth';
import { realStorage } from './helpers/realStorage';

const SERVICE = 'https://sign-in.example';
const PLAYER = { token: 'custom', uid: 'ida', name: 'Ida' };
const noGuest = async () => null;
const answer = (body: unknown, status = 200) =>
  vi.fn(async (_url: string, _init: RequestInit) => new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  vi.stubEnv('VITE_SUNHOLO_AUTH_URL', `${SERVICE}/`);
  vi.stubGlobal('localStorage', realStorage());
  window.history.replaceState(null, '', '/TwilightGame/');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('sign-in through Sunholo', () => {
  it('sends only the hash of its secret, and swaps the ticket with the secret itself', async () => {
    const address = new URL(await startSignIn());
    expect(address.origin + address.pathname).toBe(`${SERVICE}/login`);
    const challenge = address.searchParams.get('challenge')!;
    expect(challenge).toMatch(/^[A-Za-z0-9_-]{43}$/);

    window.history.replaceState(null, '', '/TwilightGame/#ticket=abc');
    const fetch = answer(PLAYER);
    vi.stubGlobal('fetch', fetch);
    expect(await finishSignIn(async () => 'guest-token', vi.fn())).toEqual(PLAYER);

    const sent = JSON.parse(fetch.mock.calls[0][1].body as string);
    expect(sent).toMatchObject({ ticket: 'abc', guestToken: 'guest-token' });
    expect(sent.secret).not.toBe(challenge);
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sent.secret));
    expect(Buffer.from(hash).toString('base64url')).toBe(challenge);
    expect(window.location.hash).toBe('');
    // A second look finds nothing: a reload must not try the used ticket again.
    expect(await finishSignIn(noGuest, vi.fn())).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('passes on whose link it is', async () => {
    const address = new URL(await startSignIn({ name: 'mossy-otter' }));
    expect(address.searchParams.get('name')).toBe('mossy-otter');
    expect(address.searchParams.has('justSignedIn')).toBe(false);
  });

  it('ignores a ticket this browser never asked for', async () => {
    window.history.replaceState(null, '', '/TwilightGame/#ticket=planted');
    const fetch = answer(PLAYER);
    vi.stubGlobal('fetch', fetch);
    expect(await finishSignIn(noGuest, vi.fn())).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
    expect(signInError()).toBeTruthy();
  });

  it('starts the game and says so when the service is down', async () => {
    await startSignIn();
    window.history.replaceState(null, '', '/TwilightGame/#ticket=abc');
    const onError = vi.fn();
    vi.stubGlobal('fetch', answer({ code: 'UNAVAILABLE' }, 502));
    expect(await finishSignIn(noGuest, onError)).toBeNull();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(signInError()).toBeTruthy();
    await startSignIn();
    expect(signInError()).toBeNull();
  });

  it('tells someone who took too long or turned back, without reporting an error', async () => {
    const onError = vi.fn();
    for (const reason of ['expired', 'refused', 'failed']) {
      await startSignIn();
      window.history.replaceState(null, '', `/TwilightGame/#signInError=${reason}`);
      expect(await finishSignIn(noGuest, onError)).toBeNull();
      expect(signInError()).toBeTruthy();
    }
    expect(onError).not.toHaveBeenCalled();
  });

  it('is off, and leaves the address alone, when no service is set', async () => {
    vi.stubEnv('VITE_SUNHOLO_AUTH_URL', '');
    window.history.replaceState(null, '', '/TwilightGame/#ticket=abc');
    expect(sunholoAuthUrl()).toBeNull();
    expect(await finishSignIn(noGuest, vi.fn())).toBeNull();
    expect(window.location.hash).toBe('#ticket=abc');
  });
});
