/**
 * Firebase Authentication Service
 *
 * Handles user authentication for TwilightGame:
 * - Email/password sign up and sign in
 * - Google sign in
 * - Sunholo sign in, with a username or email (firebase/sunholoAuth.ts)
 * - Anonymous sign in (play without account)
 * - Account linking (convert anonymous to permanent)
 * - User profile management
 */

import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithCustomToken,
  signInWithPopup,
  GoogleAuthProvider,
  signInAnonymously as firebaseSignInAnonymously,
  linkWithCredential,
  EmailAuthProvider,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  updateProfile,
  type User,
  type UserCredential,
} from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { getFirebaseAuth, getFirebaseDb, isFirebaseInitialized } from './config';
import { type UserProfile, FIRESTORE_PATHS } from './types';
import { reportError, setErrorReportingUser } from '../utils/errorReporting';
import { debugLog } from '../utils/debugLog';
import { finishSignIn, noteSignInFailed, sunholoAuthUrl } from './sunholoAuth';

// ============================================
// Types
// ============================================

export interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAnonymous: boolean;
  profileError?: string | null;
  /** What a Sunholo sign-in allows. Empty for guests and Google. */
  roles?: PlayerRoles;
  /**
   * Still signed in the old way (Google, before Sunholo sign-in). Their own save
   * works, but the rules refuse anything shared until they sign in again.
   */
  mustSignInAgain?: boolean;
  /** Signed in, but their group does not share the world with the others (yet). */
  waitingToShare?: boolean;
}

export interface PlayerRoles {
  admin?: boolean;
  /** A parent or teacher who looks after children's logins */
  adult?: boolean;
}

type AuthStateListener = (state: AuthState) => void;

// ============================================
// AuthService Class
// ============================================

class AuthService {
  private profileError: string | null = null;
  private currentUser: User | null = null;
  private isLoading = true;
  private roles: PlayerRoles = {};
  private mustSignInAgain = false;
  private waitingToShare = false;
  private listeners: Set<AuthStateListener> = new Set();
  /**
   * Run before the token is dropped. Anything that owns a per-user record the
   * rules only let its owner delete — a presence record, say — must remove it
   * here: after firebaseSignOut() the delete is refused as unauthenticated,
   * and the record stays behind as a ghost of the player for everyone else.
   */
  private beforeSignOutHooks: Set<() => Promise<void> | void> = new Set();
  private unsubscribeAuth: (() => void) | null = null;

  /**
   * Initialize auth state listener
   * Call this after Firebase is initialized
   */
  initialize(): void {
    if (!isFirebaseInitialized()) {
      console.warn('[AuthService] Firebase not initialized');
      this.isLoading = false;
      this.notifyListeners();
      return;
    }

    const auth = getFirebaseAuth();

    // Set up auth state listener
    this.unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      debugLog('AuthService', 'Auth state changed:', user ? user.uid : 'signed out');
      if (this.currentUser?.uid !== user?.uid) this.profileError = null;
      this.currentUser = user;
      this.isLoading = false;
      this.roles = {};
      this.mustSignInAgain = false;
      this.waitingToShare = false;
      this.notifyListeners();
      if (user && !user.isAnonymous) void this.readClaims(user);
    });
  }

  /** What the player may do travels in the token. Told to listeners only if it changes anything. */
  private async readClaims(user: User): Promise<void> {
    try {
      const { claims } = await user.getIdTokenResult();
      if (this.currentUser?.uid !== user.uid) return;
      this.roles = { admin: claims.admin === true, adult: claims.adult === true };
      // The service always says yes or no; a session without the claim is older than it.
      const sunholo = sunholoAuthUrl() !== null;
      this.waitingToShare = sunholo && claims.world === false;
      this.mustSignInAgain = sunholo && claims.world !== true && !this.waitingToShare;
      if (this.roles.admin || this.roles.adult || this.mustSignInAgain || this.waitingToShare) {
        this.notifyListeners();
      }
    } catch {
      // Offline with an expired token: no extra buttons until the next start.
    }
  }

  /**
   * Finish a sign-in this page has just come back from. Runs before anything
   * listens for the player, so the guest who left and the player who returned
   * are never both compared with the save on this device.
   */
  async completeSunholoSignIn(): Promise<void> {
    const auth = getFirebaseAuth();
    const player = await finishSignIn(
      async () => {
        await auth.authStateReady();
        // A guest signing in for the first time keeps their game.
        return auth.currentUser?.isAnonymous ? auth.currentUser.getIdToken() : null;
      },
      (error) => reportError(error, 'auth', { action: 'finishSunholoSignIn' })
    );
    if (!player) return;
    try {
      const { user } = await signInWithCustomToken(auth, player.token);
      const name = player.name.slice(0, 50) || 'Player';
      await this.syncProfile(user, async () => {
        if (user.displayName !== name) await updateProfile(user, { displayName: name });
        if (await this.profileExists(user.uid)) await this.updateLastLogin(user.uid);
        else await this.createUserProfile(user, name);
      });
    } catch (error) {
      noteSignInFailed();
      reportError(error, 'auth', { action: 'signInWithCustomToken' });
    }
  }

  /**
   * Clean up auth listener
   */
  destroy(): void {
    if (this.unsubscribeAuth) {
      this.unsubscribeAuth();
      this.unsubscribeAuth = null;
    }
  }

  /**
   * Subscribe to auth state changes
   */
  onAuthStateChange(callback: AuthStateListener): () => void {
    this.listeners.add(callback);
    // Immediately call with current state
    callback(this.getState());
    return () => this.listeners.delete(callback);
  }

  private notifyListeners(): void {
    const state = this.getState();
    // Keep Sentry's idea of "who" in step with auth from the one place every
    // state change funnels through, rather than at each call site — the same
    // report-at-the-source rule syncManager follows. uid only; see
    // setErrorReportingUser() for why nothing else is sent.
    setErrorReportingUser(this.currentUser?.uid ?? null);
    this.listeners.forEach((cb) => cb(state));
  }

  /**
   * Get current auth state
   */
  getState(): AuthState {
    return {
      user: this.currentUser,
      profileError: this.profileError,
      isLoading: this.isLoading,
      isAuthenticated: this.currentUser !== null,
      isAnonymous: this.currentUser?.isAnonymous ?? false,
      roles: this.roles,
      mustSignInAgain: this.mustSignInAgain,
      waitingToShare: this.waitingToShare,
    };
  }

  // ============================================
  // Sign Up / Sign In Methods
  // ============================================

  /**
   * Create a new account with email and password
   */
  async signUp(email: string, password: string, displayName: string): Promise<User> {
    const auth = getFirebaseAuth();
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    await this.syncProfile(user, () => this.createUserProfile(user, displayName));
    debugLog('AuthService', 'User signed up:', user.uid);
    return user;
  }

  /**
   * Sign in with email and password
   */
  async signIn(email: string, password: string): Promise<User> {
    const auth = getFirebaseAuth();
    const { user } = await signInWithEmailAndPassword(auth, email, password);
    await this.syncProfile(user, () => this.updateLastLogin(user.uid));
    debugLog('AuthService', 'User signed in:', user.uid);
    return user;
  }

  /**
   * Sign in with Google
   */
  async signInWithGoogle(): Promise<User> {
    const auth = getFirebaseAuth();
    const provider = new GoogleAuthProvider();
    const { user } = await signInWithPopup(auth, provider);

    await this.syncProfile(user, async () => {
      if (!(await this.profileExists(user.uid))) {
        await this.createUserProfile(user, user.displayName || 'Player');
      } else {
        await this.updateLastLogin(user.uid);
      }
    });

    debugLog('AuthService', 'User signed in with Google:', user.uid);
    return user;
  }

  /**
   * Sign in anonymously (play without creating an account)
   */
  async signInAnonymously(): Promise<User> {
    const auth = getFirebaseAuth();
    const { user } = await firebaseSignInAnonymously(auth);
    debugLog('AuthService', 'Anonymous user signed in:', user.uid);
    return user;
  }

  /**
   * Convert anonymous account to permanent account with email/password
   */
  async linkAnonymousAccount(email: string, password: string, displayName: string): Promise<User> {
    if (!this.currentUser?.isAnonymous) {
      throw new Error('Current user is not anonymous');
    }

    const credential = EmailAuthProvider.credential(email, password);
    const result: UserCredential = await linkWithCredential(this.currentUser, credential);
    await this.syncProfile(result.user, () => this.createUserProfile(result.user, displayName));

    debugLog('AuthService', 'Anonymous account linked:', result.user.uid);
    return result.user;
  }

  /**
   * Sign out
   */
  async signOut(): Promise<void> {
    const auth = getFirebaseAuth();
    for (const hook of this.beforeSignOutHooks) {
      try {
        await hook();
      } catch (error) {
        // Never let cleanup block the sign-out the player asked for.
        console.warn('[AuthService] Before-sign-out hook failed:', error);
      }
    }
    await firebaseSignOut(auth);
    debugLog('AuthService', 'User signed out');
  }

  /** Register cleanup that must run while the player is still signed in. Returns an unsubscribe. */
  onBeforeSignOut(hook: () => Promise<void> | void): () => void {
    this.beforeSignOutHooks.add(hook);
    return () => this.beforeSignOutHooks.delete(hook);
  }

  // ============================================
  // User Profile Methods
  // ============================================

  /** Authentication has succeeded even when the profile service is unavailable. */
  private async syncProfile(user: User, write: () => Promise<void>): Promise<void> {
    this.profileError = null;
    try {
      await write();
    } catch (error) {
      reportError(error, 'auth', { action: 'syncUserProfile' });
      if (this.currentUser?.uid === user.uid) {
        this.profileError =
          'You are signed in, but your account details could not sync. Check your connection and try signing in again later.';
      }
    }
    // Profile status must not emit another sign-in event: syncManager would
    // otherwise start a second initial save synchronisation.
  }

  /**
   * Create user profile in Firestore
   */
  private async createUserProfile(user: User, displayName: string): Promise<void> {
    const db = getFirebaseDb();
    const profileRef = doc(db, FIRESTORE_PATHS.userProfile(user.uid));

    const profile: Omit<UserProfile, 'createdAt' | 'lastLoginAt'> & {
      createdAt: ReturnType<typeof serverTimestamp>;
      lastLoginAt: ReturnType<typeof serverTimestamp>;
    } = {
      displayName,
      email: user.email,
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
      settings: {
        musicVolume: 0.7,
        sfxVolume: 1.0,
        preferredLanguage: 'en-GB',
      },
    };

    await setDoc(profileRef, profile, { merge: true });
    debugLog('AuthService', 'User profile created for:', user.uid);
  }

  /**
   * Update last login timestamp
   */
  private async updateLastLogin(userId: string): Promise<void> {
    const db = getFirebaseDb();
    const profileRef = doc(db, FIRESTORE_PATHS.userProfile(userId));
    await setDoc(
      profileRef,
      {
        lastLoginAt: serverTimestamp(),
      },
      { merge: true }
    );
  }

  /**
   * Check if user profile exists
   */
  private async profileExists(userId: string): Promise<boolean> {
    const db = getFirebaseDb();
    const profileRef = doc(db, FIRESTORE_PATHS.userProfile(userId));
    const snapshot = await getDoc(profileRef);
    return snapshot.exists();
  }

  /**
   * Get user profile from Firestore
   */
  async getUserProfile(): Promise<UserProfile | null> {
    if (!this.currentUser) {
      return null;
    }

    const db = getFirebaseDb();
    const profileRef = doc(db, FIRESTORE_PATHS.userProfile(this.currentUser.uid));
    const snapshot = await getDoc(profileRef);

    if (!snapshot.exists()) {
      return null;
    }

    return snapshot.data() as UserProfile;
  }

  /**
   * Update user profile settings
   */
  async updateUserSettings(settings: Partial<UserProfile['settings']>): Promise<void> {
    if (!this.currentUser) {
      throw new Error('Not authenticated');
    }

    const db = getFirebaseDb();
    const profileRef = doc(db, FIRESTORE_PATHS.userProfile(this.currentUser.uid));
    await setDoc(
      profileRef,
      {
        settings,
      },
      { merge: true }
    );
  }

  // ============================================
  // Helper Methods
  // ============================================

  /**
   * Get current user (or null if not signed in)
   */
  getUser(): User | null {
    return this.currentUser;
  }

  /**
   * Check if user is authenticated
   */
  isAuthenticated(): boolean {
    return this.currentUser !== null;
  }

  /**
   * Check if current user is anonymous
   */
  isAnonymous(): boolean {
    return this.currentUser?.isAnonymous ?? false;
  }

  /**
   * Get user ID (or null if not signed in)
   */
  getUserId(): string | null {
    return this.currentUser?.uid ?? null;
  }
}

// Singleton instance
export const authService = new AuthService();
