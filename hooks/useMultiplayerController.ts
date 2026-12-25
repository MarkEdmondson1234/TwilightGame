/**
 * MultiplayerController — domain controller for shared-world presence.
 *
 * Owns the whole multiplayer lifecycle so App.tsx only has to wire it:
 *  - joins and leaves a map's presence room as the player moves between maps
 *  - feeds inbound presence into RemotePlayerManager
 *  - publishes the local player at a throttled rate from the game loop
 *  - exposes the emote action and the "who else is here" count for the HUD
 *
 * Nothing here is allowed to break the game loop. Presence is a garnish: if
 * Firebase is missing, the database URL is unset, the player is signed out, or
 * the current map is private, this hook quietly does nothing and the game is
 * exactly the single-player game.
 *
 * See design_docs/planned/MULTIPLAYER.md
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { MULTIPLAYER, MULTIPLAYER_ENABLED, DEBUG } from '../constants';
import { isSharedMap } from '../multiplayer/sharedMaps';
import { eventBus, GameEvent } from '../utils/EventBus';
import { getPresenceService, getAuthService, whenFirebaseSettled } from '../firebase/safe';
import { remotePlayerManager } from '../multiplayer/RemotePlayerManager';
import { shouldPublish } from '../multiplayer/publishPolicy';
import { getLocalEmote, setLocalEmote, clearLocalEmote } from '../multiplayer/localEmote';
import type { EmoteId } from '../multiplayer/emotes';
import { PRESENCE_REASON_TEXT } from '../multiplayer/presenceStatus';
import type { PresenceUnavailableReason } from '../multiplayer/presenceStatus';
import type { LocalPresenceState } from '../multiplayer/types';

export interface UseMultiplayerControllerProps {
  /** Map the player is currently on */
  currentMapId: string;

  /**
   * Read the local player's publishable state. Called from the game loop, so it
   * must be cheap and must read from refs rather than React state.
   * Return null to suppress publishing (e.g. before the character exists).
   */
  getLocalPresence: () => LocalPresenceState | null;
}

export interface UseMultiplayerControllerReturn {
  /** True when presence is actually running on this map */
  isActive: boolean;

  /** How many other players are on this map */
  remotePlayerCount: number;

  /** Their display names, for the HUD */
  remotePlayerNames: string[];

  /** Call once per frame from the game loop */
  tickMultiplayer: (now: number) => void;

  /** Play an emote — publishes it and shows it above the local player */
  sendEmote: (emote: EmoteId) => void;
}

/**
 * Say — once per distinct situation, and regardless of debug flags — why the
 * player is alone on a map where they expected company.
 *
 * Deliberately not gated behind DEBUG.MULTIPLAYER. The whole failure mode is
 * that nothing happens and nothing is logged, which leaves two people staring
 * at empty fields with no way to tell whether the problem is their account,
 * the deploy, or the game.
 */
let lastPresenceNotice = '';
function noticePresenceState(mapId: string, reason: PresenceUnavailableReason | null): void {
  const notice = `${mapId}:${reason ?? 'ok'}`;
  if (notice === lastPresenceNotice) return;
  lastPresenceNotice = notice;

  if (reason) {
    console.warn(
      `[Multiplayer] Other players will not appear on "${mapId}": ${PRESENCE_REASON_TEXT[reason]}.`
    );
  }
}

/**
 * The presence transport is always reached through firebase/safe, never cached.
 *
 * getPresenceService() returns a no-op stub until the dynamic Firebase import
 * has settled. Holding on to the result therefore risks latching onto that stub
 * for the lifetime of the session — which is exactly the bug that made presence
 * silently dead in production on the first deploy. Re-reading it is a property
 * lookup, so there is nothing to gain by caching it anyway.
 */
type PresenceTransport = ReturnType<typeof getPresenceService>;

export function useMultiplayerController(
  props: UseMultiplayerControllerProps
): UseMultiplayerControllerReturn {
  const { currentMapId, getLocalPresence } = props;

  const [isActive, setIsActive] = useState(false);
  const [remotePlayerCount, setRemotePlayerCount] = useState(0);
  const [remotePlayerNames, setRemotePlayerNames] = useState<string[]>([]);

  // Always-fresh mirror, so the game-loop callback below never goes stale.
  const getLocalPresenceRef = useRef(getLocalPresence);
  getLocalPresenceRef.current = getLocalPresence;

  const lastPublishedRef = useRef<LocalPresenceState | null>(null);
  const lastPublishAtRef = useRef(0);
  const activeRef = useRef(false);

  /**
   * Bumped when Firebase finishes loading and on every auth state change.
   * Presence needs an authenticated user (the same requirement the community
   * garden has), so joining must be retried when the player signs in — not just
   * when they walk to a different map.
   */
  const [authTick, setAuthTick] = useState(0);

  // -------------------------------------------------------------------------
  // Inbound presence → RemotePlayerManager
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (!MULTIPLAYER_ENABLED) return;

    let unsubscribePresence: (() => void) | null = null;
    let unsubscribeAuth: (() => void) | null = null;
    let cancelled = false;

    void (async () => {
      // Subscribing before the module has settled would attach to the stub and
      // never receive anything.
      const loaded = await whenFirebaseSettled();
      if (cancelled || !loaded) return;

      unsubscribePresence = getPresenceService().onPresence((event) => {
        if (event.type === 'left') {
          remotePlayerManager.remove(event.uid);
        } else {
          remotePlayerManager.apply(event.uid, event.wire);
        }
      });

      // Re-drive the join effect below whenever sign-in state changes.
      unsubscribeAuth = getAuthService().onAuthStateChange(() => {
        if (!cancelled) setAuthTick((tick) => tick + 1);
      });
    })();

    return () => {
      cancelled = true;
      unsubscribePresence?.();
      unsubscribeAuth?.();
    };
  }, []);

  // -------------------------------------------------------------------------
  // Room membership follows the current map
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (!MULTIPLAYER_ENABLED) return;

    let cancelled = false;

    const join = async () => {
      await whenFirebaseSettled();
      if (cancelled) return;
      const presence: PresenceTransport = getPresenceService();

      // A private map (personal garden, random shop) or an
      // unavailable backend both mean the same thing: nobody to see here.
      const status = presence.getStatus();
      if (isSharedMap(currentMapId)) noticePresenceState(currentMapId, status.reason);

      if (!isSharedMap(currentMapId) || !status.available) {
        await presence.leaveRoom();
        // Already on another map: its own join decides who is there.
        if (cancelled) return;
        remotePlayerManager.setMap(null);
        activeRef.current = false;
        setIsActive(false);
        setRemotePlayerCount(0);
        setRemotePlayerNames([]);
        return;
      }

      remotePlayerManager.setMap(currentMapId);
      // Nothing can be sent between rooms. Trying would count as sent, and leave
      // a player who stands still unseen until the next heartbeat.
      activeRef.current = false;

      const joined = await presence.enterRoom(currentMapId);
      if (cancelled) return;

      // Force a publish on arrival, so we appear immediately rather than after
      // the first movement threshold is crossed.
      lastPublishedRef.current = null;
      lastPublishAtRef.current = 0;
      activeRef.current = joined;
      setIsActive(joined);
      if (joined) {
        // One line per map, always on (console.info, not debugLog — which is
        // off in production): the counterpart to the warning above, so a bug
        // report can show presence working as well as failing.
        console.info(`[Multiplayer] Presence active on "${currentMapId}" as ${status.uid}`);
      } else {
        console.warn(`[Multiplayer] Could not join the presence room for "${currentMapId}"`);
      }
    };

    void join();

    return () => {
      cancelled = true;
    };
  }, [currentMapId, authTick]);

  // Leave cleanly on unmount so we do not rely solely on onDisconnect().
  useEffect(() => {
    return () => {
      clearLocalEmote();
      remotePlayerManager.clear();
      void getPresenceService().leaveRoom();
    };
  }, []);

  // -------------------------------------------------------------------------
  // Join/leave → HUD state (positions never come through here)
  // -------------------------------------------------------------------------
  useEffect(() => {
    const refresh = () => {
      setRemotePlayerCount(remotePlayerManager.getCount());
      setRemotePlayerNames(remotePlayerManager.getNames());
    };
    const unsubscribers = [
      eventBus.on(GameEvent.REMOTE_PLAYER_JOINED, refresh),
      eventBus.on(GameEvent.REMOTE_PLAYER_LEFT, refresh),
    ];
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, []);

  // -------------------------------------------------------------------------
  // Game loop tick: interpolate remote players, publish ourselves
  // -------------------------------------------------------------------------
  const tickMultiplayer = useCallback((now: number) => {
    if (!MULTIPLAYER_ENABLED) return;

    try {
      // Interpolation must keep running even when we are not publishing, so
      // remote players glide rather than freeze while a modal is open.
      remotePlayerManager.tick(now);

      if (!activeRef.current) return;

      const base = getLocalPresenceRef.current();
      if (!base) return;

      const next: LocalPresenceState = { ...base, emote: getLocalEmote(now) };
      const reason = shouldPublish(lastPublishedRef.current, next, now, lastPublishAtRef.current, {
        publishHz: MULTIPLAYER.PUBLISH_HZ,
        moveThresholdTiles: MULTIPLAYER.MOVE_THRESHOLD_TILES,
        heartbeatMs: MULTIPLAYER.HEARTBEAT_MS,
      });
      if (!reason) return;

      lastPublishedRef.current = next;
      lastPublishAtRef.current = now;
      if (DEBUG.MULTIPLAYER) console.log(`[Multiplayer] Publishing (${reason})`);
      // Fire and forget: a dropped position update is replaced 200 ms later,
      // and awaiting here would stall the frame.
      void getPresenceService().publish(next);
    } catch (error) {
      // A presence bug must never be able to stop the game loop.
      console.warn('[Multiplayer] Tick failed:', error);
    }
  }, []);

  const sendEmote = useCallback((emote: EmoteId) => {
    setLocalEmote(emote);
    // Emotes bypass the movement throttle in shouldPublish() via the
    // state-change branch, so the next tick sends this immediately.
  }, []);

  return { isActive, remotePlayerCount, remotePlayerNames, tickMultiplayer, sendEmote };
}
