/** @vitest-environment node */
/**
 * Guests may look at the shared world but not add to it. That takes two halves
 * which drift silently: a rule without the check in the game turns every guest's
 * tap into an error report; a check without the rule stops nobody.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readdirSync, readFileSync } from 'fs';
import { howToJoinIn, isLookingOnly } from '../firebase/guestAccess';

const auth = (isAnonymous: boolean, mustSignInAgain = false, waitingToShare = false) => ({
  getState: () => ({ isAnonymous, mustSignInAgain, waitingToShare }),
});

describe('guests', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('only look, once there is a sign-in service to join in with', () => {
    vi.stubEnv('VITE_SUNHOLO_AUTH_URL', '');
    expect(isLookingOnly(auth(true))).toBe(false);
    vi.stubEnv('VITE_SUNHOLO_AUTH_URL', 'https://sign-in.example');
    expect(isLookingOnly(auth(true))).toBe(true);
    expect(isLookingOnly(auth(false))).toBe(false);
    // Signed in before the change: the rules refuse them as well.
    expect(isLookingOnly(auth(false, true))).toBe(true);
    // Signed in, but no admin has let their group in.
    expect(isLookingOnly(auth(false, false, true))).toBe(true);
    expect(howToJoinIn(auth(false, false, true))).toContain('admin');
    expect(howToJoinIn(auth(true))).toContain('Sign in');
  });

  it('do not meet the other players', () => {
    const { rules } = JSON.parse(readFileSync('database.rules.json', 'utf8'));
    for (const [root, rooms] of Object.entries<Record<string, Record<string, string>>>(rules)) {
      for (const room of Object.values(rooms)) {
        expect(room['.read'], root).toBe('auth.token.world === true');
      }
    }
  });

  it('do not read what players said to the villagers', async () => {
    const rules = readFileSync('firestore.rules', 'utf8');
    const block = rules.split('match /conversations/{npcId}/summaries/{summaryId} {')[1];
    expect(block.match(/allow read: if ([^;]+);/)?.[1]).toBe('mayShare()');

    vi.stubEnv('VITE_SUNHOLO_AUTH_URL', 'https://sign-in.example');
    const state = { isAnonymous: true, mustSignInAgain: false, waitingToShare: false };
    let signedIn = true;
    const getDocs = vi.fn(async () => [{ data: () => ({ topic: 'turnips' }) }]);
    vi.doMock('../firebase/config', () => ({
      getFirebaseDb: () => ({}),
      isFirebaseInitialized: () => true,
    }));
    vi.doMock('../firebase/authService', () => ({
      authService: { isAuthenticated: () => signedIn, getState: () => state },
    }));
    vi.doMock('firebase/firestore', async (original) => ({
      ...(await original<typeof import('firebase/firestore')>()),
      collection: vi.fn(),
      query: vi.fn(),
      orderBy: vi.fn(),
      limit: vi.fn(),
      getDocs,
    }));
    const { sharedDataService } = await import('../firebase/sharedDataService');

    expect(await sharedDataService.getNPCGossip('mum', 'Mum')).toBeNull(); // Guest
    Object.assign(state, { isAnonymous: false, waitingToShare: true });
    expect(await sharedDataService.getNPCGossip('mum', 'Mum')).toBeNull(); // Group not let in
    Object.assign(state, { waitingToShare: false });
    signedIn = false;
    expect(await sharedDataService.getNPCGossip('mum', 'Mum')).toBeNull(); // Signed out
    expect(getDocs).not.toHaveBeenCalled();
    signedIn = true;
    expect(await sharedDataService.getNPCGossip('mum', 'Mum')).toContain('turnips');
  });

  it('are refused by every shared rule', () => {
    const open: string[] = [];
    const [, shared] = readFileSync('firestore.rules', 'utf8').split('// Shared Data (');
    for (const [rule, how] of shared.matchAll(
      /allow (?:create|update|delete|write)[^:]*:\s*if ([^;]+);/g
    )) {
      if (!/^(mayShare\(\)|isAdmin\(\)|isOwner\(userId\)$|false$)/.test(how.trim()))
        open.push(rule);
    }
    for (const [rule, how] of readFileSync('database.rules.json', 'utf8').matchAll(
      /"\.write": "([^"]+)"/g
    )) {
      if (!how.startsWith('auth.token.world === true')) open.push(rule);
    }
    expect(open, 'Start the rule with mayShare() / auth.token.world === true').toEqual([]);
  });

  it('are asked about by every file that writes shared data', () => {
    const own = ['authService.ts', 'cloudSaveService.ts']; // Write only under users/{uid}
    const unasked = readdirSync('firebase').filter((file) => {
      if (!file.endsWith('.ts') || own.includes(file)) return false;
      const source = readFileSync(`firebase/${file}`, 'utf8');
      const writes =
        /\b(setDoc|addDoc|updateDoc|deleteDoc|runTransaction|set|push|update|remove),?\n?[^;]*from 'firebase\/(firestore|database)'/;
      return writes.test(source) && !source.includes('isLookingOnly(');
    });
    expect(unasked, 'Ask isLookingOnly(authService) before writing').toEqual([]);
  });
});
