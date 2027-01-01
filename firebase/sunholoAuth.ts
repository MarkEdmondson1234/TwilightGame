/**
 * Sign-in through Sunholo auth.
 *
 * The page leaves for the sign-in service and comes back with a one-minute
 * ticket in the address, which is swapped for a Firebase token. Before leaving
 * it keeps a random secret and sends only its hash, so a ticket copied from the
 * address bar is no use to anybody else.
 *
 * Off unless VITE_SUNHOLO_AUTH_URL is set. The service is `src/bridge` in the
 * auth-server repo. No Firebase import here: this stays usable by the UI.
 */

const PENDING_KEY = 'twilight_sign_in_pending';
/** As long as the service allows for typing a password. */
const PENDING_MS = 30 * 60 * 1000;
const TIMEOUT_MS = 10_000;

export interface SunholoPlayer {
  /** A Firebase custom token */
  token: string;
  uid: string;
  name: string;
}

export interface Invite {
  id: string;
  email: string;
  name: string;
  state: 'open' | 'accepted' | 'expired' | 'cancelled';
}

/** A family or class, as a game admin sees it. */
export interface PlayerGroup {
  id: string;
  name: string;
  /** In the shared world with the others */
  shared: boolean;
  adults: { name: string; email: string }[];
  /** How many children's logins it has */
  children: number;
}

export function sunholoAuthUrl(): string | null {
  const url = import.meta.env.VITE_SUNHOLO_AUTH_URL as string | undefined;
  return url ? url.replace(/\/+$/, '') : null;
}

function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/**
 * `#signIn` is where the service sends someone who followed a mailed link in this
 * browser. `#signIn=mossy-otter` is a player's personal link, with their username.
 */
const SIGN_IN_HASH = /^#signIn(?:=(.*))?$/;
export const isAskedToSignIn = (): boolean =>
  !!sunholoAuthUrl() && SIGN_IN_HASH.test(window.location.hash);
/** Whose personal link this is, or null. */
export const askedToSignInAs = (): string | null =>
  new URLSearchParams(window.location.hash.slice(1)).get('signIn') || null;
export function clearSignInRequest(): void {
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
}

export interface SignInOptions {
  /** Lets the service use a sign-in from the last few minutes instead of asking again. */
  justSignedIn?: boolean;
  /** Filled in on the sign-in page. */
  name?: string;
}

/** Remembers this sign-in and returns the address to go to. */
export async function startSignIn({ justSignedIn, name }: SignInOptions = {}): Promise<string> {
  const service = sunholoAuthUrl();
  if (!service) throw new Error('Sign-in is not set up');
  returnError = null;
  const secret = base64Url(crypto.getRandomValues(new Uint8Array(32)));
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  // localStorage, not sessionStorage: a game added to an iPad's home screen can
  // come back in a different tab from the one it left.
  localStorage.setItem(PENDING_KEY, JSON.stringify({ secret, startedAt: Date.now() }));
  const query = new URLSearchParams({
    return: window.location.origin + import.meta.env.BASE_URL,
    challenge: base64Url(new Uint8Array(hash)),
    lang: 'en',
    ...(justSignedIn && { justSignedIn: '1' }),
    ...(name && { name }),
  });
  return `${service}/login?${query}`;
}

const MESSAGES: Record<string, string> = {
  expired: 'That took too long. Please try signing in again.',
  refused: 'You were not signed in.',
};
const FAILED = 'Sign-in did not work this time. Please try again.';

let returnError: string | null = null;
/** Why the last sign-in did not finish, until the next one starts. */
export const signInError = (): string | null => returnError;

let finishing = false;
/** True from landing back on the page until the ticket has been swapped. */
export function isReturningFromSignIn(): boolean {
  return (
    finishing ||
    isAskedToSignIn() ||
    (!!sunholoAuthUrl() && /[#&](ticket|signInError)=/.test(window.location.hash))
  );
}

/**
 * Finish a sign-in this page was sent back from. Null on an ordinary visit.
 * Never throws: whatever goes wrong, the game must still start.
 */
export async function finishSignIn(
  guestToken: () => Promise<string | null>,
  onError: (error: unknown) => void
): Promise<SunholoPlayer | null> {
  const service = sunholoAuthUrl();
  const answer = new URLSearchParams(window.location.hash.slice(1));
  const ticket = answer.get('ticket');
  const refusal = answer.get('signInError');
  if (!service || (!ticket && !refusal)) return null;

  // Out of the address bar and the history before anything else happens.
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
  const pending = readPending();
  localStorage.removeItem(PENDING_KEY);
  if (!ticket || !pending) {
    returnError = MESSAGES[refusal ?? 'expired'] ?? FAILED;
    return null;
  }

  finishing = true;
  try {
    const guest = await guestToken();
    const response = await fetch(`${service}/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ticket, secret: pending, ...(guest && { guestToken: guest }) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Sign-in service answered ${response.status}`);
    return (await response.json()) as SunholoPlayer;
  } catch (error) {
    returnError = FAILED;
    onError(error);
    return null;
  } finally {
    finishing = false;
  }
}

/** For a caller whose own last step failed after finishSignIn() succeeded. */
export function noteSignInFailed(): void {
  returnError = FAILED;
}

function readPending(): string | null {
  try {
    const { secret, startedAt } = JSON.parse(localStorage.getItem(PENDING_KEY) ?? '');
    return Date.now() - startedAt < PENDING_MS && typeof secret === 'string' ? secret : null;
  } catch {
    return null;
  }
}

/** Where a parent or teacher looks after their children's logins. */
export function myGroupUrl(): string | null {
  const service = sunholoAuthUrl();
  return service && `${service}/my-group`;
}

async function ask<T>(path: string, idToken: string, body?: object): Promise<T> {
  const response = await fetch(`${sunholoAuthUrl()}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { authorization: `Bearer ${idToken}`, 'content-type': 'application/json' },
    ...(body && { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const answer = (await response.json().catch(() => ({}))) as T & { code?: string };
  if (!response.ok) throw new Error(answer.code ?? `HTTP_${response.status}`);
  return answer;
}

export const listInvites = async (idToken: string): Promise<Invite[]> =>
  (await ask<{ invites: Invite[] }>('/invites', idToken)).invites;

export const sendInvite = (
  idToken: string,
  invite: { email: string; name: string; group: string; locale: 'en' | 'da' }
): Promise<Invite> => ask<Invite>('/invites', idToken, invite);

/** Every group, those outside the shared world first. Game admins only. */
export const listGroups = async (idToken: string): Promise<PlayerGroup[]> =>
  (await ask<{ groups: PlayerGroup[] }>('/groups', idToken)).groups;

/** Lets a group into the shared world, or takes it out. */
export const shareWorld = (
  idToken: string,
  groupId: string,
  shared: boolean
): Promise<{ shared: boolean }> =>
  ask(`/groups/${encodeURIComponent(groupId)}/world`, idToken, { shared });
