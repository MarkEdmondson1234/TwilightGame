/** @vitest-environment node */
/**
 * Guests may look at the shared world but not add to it. That takes two halves
 * which drift silently: a rule without the check in the game turns every guest's
 * tap into an error report; a check without the rule stops nobody.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readdirSync, readFileSync } from 'fs';
import { isLookingOnly } from '../firebase/guestAccess';

const auth = (isAnonymous: boolean, mustSignInAgain = false) => ({
  getState: () => ({ isAnonymous, mustSignInAgain }),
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
