/** @vitest-environment node */
/**
 * A player signed in before Sunholo sign-in still has a valid session, but no
 * `world` claim, so the rules refuse everything they share. They looked signed
 * in, and friends simply could not see them or what they made.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const session = vi.hoisted(() => ({ claims: {} as Record<string, unknown> }));
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (_: unknown, cb: (user: unknown) => void) => {
    cb({
      uid: 'player',
      isAnonymous: false,
      getIdTokenResult: async () => ({ claims: session.claims }),
    });
    return () => {};
  },
  GoogleAuthProvider: vi.fn(),
  EmailAuthProvider: {},
}));
vi.mock('firebase/firestore', () => ({}));
vi.mock('../../firebase/config', () => ({
  getFirebaseAuth: () => ({}),
  getFirebaseDb: () => ({}),
  isFirebaseInitialized: () => true,
}));
vi.mock('../../utils/errorReporting', () => ({
  reportError: vi.fn(),
  setErrorReportingUser: vi.fn(),
}));
import { authService } from '../../firebase/authService';
import { isLookingOnly } from '../../firebase/guestAccess';

async function signedInWith(claims: Record<string, unknown>) {
  session.claims = claims;
  const heard = vi.fn();
  const stop = authService.onAuthStateChange(heard);
  authService.initialize();
  await new Promise((resolve) => setTimeout(resolve));
  stop();
  return heard.mock.lastCall![0].mustSignInAgain;
}

beforeEach(() => vi.stubEnv('VITE_SUNHOLO_AUTH_URL', 'https://sign-in.example'));
afterEach(() => vi.unstubAllEnvs());

it('is asked to sign in again, and only looks until then', async () => {
  expect(await signedInWith({})).toBe(true);
  expect(isLookingOnly(authService)).toBe(true);
});

it('is not asked when only waiting to be let in: signing in again would not help', async () => {
  expect(await signedInWith({ world: false })).toBe(false);
  expect(authService.getState().waitingToShare).toBe(true);
  expect(isLookingOnly(authService)).toBe(true);
});

it('is not asked with a new sign-in', async () => {
  expect(await signedInWith({ world: true })).toBe(false);
  expect(isLookingOnly(authService)).toBe(false);
});

it('is not asked where Sunholo sign-in is not set up', async () => {
  vi.stubEnv('VITE_SUNHOLO_AUTH_URL', '');
  expect(await signedInWith({})).toBe(false);
});
