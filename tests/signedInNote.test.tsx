/** "Continue as Lila" is only the game on this device: the title must say who is signed in. */
import { afterEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

const auth = vi.hoisted(() => ({ state: {} as object }));
vi.mock('../firebase/safe', () => ({
  whenFirebaseSettled: async () => true,
  getAuthService: () => ({
    onAuthStateChange: (cb: (state: object) => void) => (cb(auth.state), () => {}),
  }),
}));
import SignedInNote from '../components/account/SignedInNote';

afterEach(() => vi.unstubAllEnvs());

it.each([
  [{ user: null }, /Not signed in/],
  [{ user: { isAnonymous: true } }, /guest, not signed in/],
  [{ user: { displayName: 'Sam' } }, /Signed in as Sam/],
  [{ user: { displayName: 'Sam' }, mustSignInAgain: true }, /sign in again/],
])('says who is signed in: %j', async (state, words) => {
  vi.stubEnv('VITE_SUNHOLO_AUTH_URL', 'https://sign-in.example');
  auth.state = { isLoading: false, ...state };
  render(<SignedInNote />);
  expect(await screen.findByText(words)).toBeInTheDocument();
});

it('says nothing until it knows', async () => {
  vi.stubEnv('VITE_SUNHOLO_AUTH_URL', 'https://sign-in.example');
  auth.state = { isLoading: true, user: null };
  render(<SignedInNote />);
  await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
});
