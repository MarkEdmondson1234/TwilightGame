/**
 * SharedPlacedItemsController — furniture, wreaths and everything else players
 * put down, visible to both of them.
 *
 * Owns the whole lifecycle so App.tsx only wires it: mirror the current shared
 * map, publish what we place, delete what we pick up. GameState merges the
 * mirror into `getPlacedItems()`, so nothing else in the game needs to know
 * this exists.
 *
 * Reconciliation is a diff rather than a per-action write, because a placement
 * can happen in a dozen ways (crafted a wreath, dropped an item, a manager
 * placed a seasonal decoration) and every one of them already emits
 * PLACED_ITEMS_CHANGED. Publishing "everything local that is not yet published,
 * delete everything published that is no longer anywhere" catches all of them
 * without touching a single call site.
 */

import { useEffect, useState } from 'react';
import { MULTIPLAYER_ENABLED, DEBUG } from '../constants';
import { sharesFurniture } from '../multiplayer/sharedMaps';
import { eventBus, GameEvent } from '../utils/EventBus';
import { gameState } from '../GameState';
import { getSharedPlacedItemsService, getAuthService, whenFirebaseSettled } from '../firebase/safe';
import { isEveryonesOwn, sharedPlacedItemsManager } from '../multiplayer/sharedPlacedItems';
import { PlacedItemPictures } from '../multiplayer/placedItemPictures';
import { planPlacedItems } from '../multiplayer/placedItemsPlan';
import { loadPaintingImageDetailed } from '../utils/paintingImageService';
import { reportMessageOnce } from '../utils/errorReporting';
import { debugLog } from '../utils/debugLog';

export interface UseSharedPlacedItemsControllerProps {
  /** Map the player is currently on */
  currentMapId: string;
}

export interface UseSharedPlacedItemsControllerReturn {
  /** True when placement is being shared on this map */
  isSharingPlacedItems: boolean;
}

/** Remember, in the save, that the server has these items of ours. */
function noteShared(ids: Iterable<string>): void {
  const unnoted = new Set(
    gameState.getAllPlacedItems().flatMap((item) => (item.wasShared ? [] : [item.id]))
  );
  const updates = [...ids].filter((id) => unnoted.has(id)).map((id) => [id, { wasShared: true }]);
  gameState.updatePlacedItemsFromWorld(new Map(updates as Array<[string, { wasShared: true }]>));
}

/**
 * Send our items the world is missing, and let go of those somebody picked up.
 *
 * Where an item differs, whoever changed it last is right. After a change made
 * here that is us. Otherwise it is the world: the starter bed has the same id for
 * everyone, so a new player must not put a bed that was moved back in its place.
 */
function settleOwnItems(mapId: string, changedBy: 'us' | 'world'): void {
  const service = getSharedPlacedItemsService();
  // Before the server's first answer "not in the world" is only "not known yet".
  if (!service.isAvailable() || !service.hasAnswered()) return;
  if (sharedPlacedItemsManager.getMapId() !== mapId) return;

  const local = gameState
    .getAllPlacedItems()
    .filter((item) => item.mapId === mapId && !isEveryonesOwn(item));
  const plan = planPlacedItems(local, (id) => sharedPlacedItemsManager.get(id));
  const outgoing = [...plan.publish];
  if (changedBy === 'us') {
    outgoing.push(...plan.changed.map(({ ours }) => ours));
  } else {
    gameState.updatePlacedItemsFromWorld(
      new Map(plan.changed.map(({ theirs }) => [theirs.id, theirs]))
    );
  }
  for (const item of outgoing) {
    if (DEBUG.MULTIPLAYER) debugLog('SharedItems', `Publishing ${item.itemId}`);
    void service.writeItem(item).then((accepted) => {
      if (accepted) noteShared([item.id]);
    });
  }
  for (const id of plan.pickedUp) gameState.removePlacedItem(id);
}

export function useSharedPlacedItemsController(
  props: UseSharedPlacedItemsControllerProps
): UseSharedPlacedItemsControllerReturn {
  const { currentMapId } = props;
  const [isSharingPlacedItems, setIsSharingPlacedItems] = useState(false);

  /**
   * Bumped on every auth state change, exactly as presence does.
   *
   * Firebase restores the signed-in session *after* the game has loaded its
   * first map, so without this the mirror below saw `isAvailable()` false on a
   * resumed session, gave up, and never retried — another player's furniture
   * stayed invisible until the player happened to walk to a different map and
   * back.
   */
  const [authTick, setAuthTick] = useState(0);

  // Mirror the current map.
  useEffect(() => {
    if (!MULTIPLAYER_ENABLED) return;

    let cancelled = false;

    void (async () => {
      await whenFirebaseSettled();
      const service = getSharedPlacedItemsService();

      if (!sharesFurniture(currentMapId) || !service.isAvailable()) {
        service.stopListening();
        sharedPlacedItemsManager.setMap(null);
        if (!cancelled) setIsSharingPlacedItems(false);
        return;
      }

      const listening = service.startListening(currentMapId);
      if (!cancelled) setIsSharingPlacedItems(listening);
    })();

    return () => {
      cancelled = true;
    };
  }, [currentMapId, authTick]);

  // Inbound changes → tell the game to re-read. The renderer already listens for
  // PLACED_ITEMS_CHANGED, so another player's bench appears by the same path as
  // one of our own.
  useEffect(() => {
    if (!MULTIPLAYER_ENABLED) return;

    let unsubscribe: (() => void) | null = null;
    let unsubscribeAnswer: (() => void) | null = null;
    let unsubscribeAuth: (() => void) | null = null;
    let cancelled = false;

    const announce = () => {
      eventBus.emit(GameEvent.PLACED_ITEMS_CHANGED, {
        mapId: sharedPlacedItemsManager.getMapId() ?? '',
        action: 'sync',
      });
    };

    /**
     * Someone picked up an item that is also in our own save.
     *
     * Local state wins in getPlacedItems(), and it is what the outbound
     * reconcile publishes — so an item deleted by another player stayed on our
     * screen *and* was republished on our next placement. Picking up somebody's
     * bench therefore duplicated it rather than moving it, and a bench they
     * removed came back. Following the deletion into local state is what keeps
     * the two stores telling the same story.
     */
    const followRemovals = (removedIds: string[]) => {
      for (const id of removedIds) {
        if (!gameState.getAllPlacedItems().some((item) => item.id === id)) continue;
        if (DEBUG.MULTIPLAYER) debugLog('SharedItems', `${id} was picked up by someone else`);
        // Safe against a loop: the document is already gone from publishedIds,
        // so the reconcile this triggers has nothing left to delete.
        gameState.removePlacedItem(id);
      }
    };

    const pictures = new PlacedItemPictures({
      load: loadPaintingImageDetailed,
      onArrived: announce,
      onGivenUp: ({ itemId, paintingId, mapId }, reason) => {
        // Said once, out loud and to Sentry, because "I can see her wreath and
        // she can't see mine" has no other trace: the item syncs fine, only its
        // picture is absent, and the reason names which side lost it (`missing`
        // = never uploaded by its maker; `signed-out` = we could not ask yet).
        console.warn(
          `[SharedItems] No picture for ${itemId} (${paintingId}): ${reason}. Showing its icon instead.`
        );
        reportMessageOnce('Shared placed item picture unavailable', 'shared_world', {
          paintingId,
          itemId,
          mapId,
          reason,
          signedIn: getAuthService().getState().isAuthenticated,
        });
      },
    });

    void (async () => {
      const loaded = await whenFirebaseSettled();
      if (cancelled || !loaded) return;

      unsubscribe = getSharedPlacedItemsService().onChange((removedIds) => {
        followRemovals(removedIds);
        const mapId = sharedPlacedItemsManager.getMapId();
        if (mapId) settleOwnItems(mapId, 'world');
        pictures.fetchMissing();
        announce();
      });

      // Whatever we put down while offline, signed out or before this item could
      // be shared goes out now, rather than when we next happen to place something.
      unsubscribeAnswer = getSharedPlacedItemsService().onFirstAnswer((confirmedIds) => {
        noteShared(confirmedIds);
        const mapId = sharedPlacedItemsManager.getMapId();
        if (!mapId) return;
        settleOwnItems(mapId, 'world');
        announce();
      });

      // Re-drive the mirror above whenever sign-in state changes.
      unsubscribeAuth = getAuthService().onAuthStateChange(() => {
        if (!cancelled) setAuthTick((tick) => tick + 1);
      });
    })();

    return () => {
      cancelled = true;
      pictures.stop();
      unsubscribe?.();
      unsubscribeAnswer?.();
      unsubscribeAuth?.();
    };
  }, []);

  // Outbound: publish what we have, delete what nobody has any more.
  useEffect(() => {
    if (!MULTIPLAYER_ENABLED) return;

    const reconcile = (payload: { mapId: string; action?: string }) => {
      // A 'sync' is the mirror telling us about somebody else's change. Acting
      // on it would publish their items straight back and could delete an item
      // mid-flight, so inbound changes never trigger an outbound pass.
      if (payload.action === 'sync') return;
      if (!sharesFurniture(currentMapId)) return;

      const service = getSharedPlacedItemsService();
      if (!service.isAvailable()) return;

      settleOwnItems(currentMapId, 'us');

      const localIds = new Set(gameState.getAllPlacedItems().map((item) => item.id));
      // A document that is neither ours nor still in the mirror is one we just
      // picked up: removePlacedItem drops it from the mirror optimistically, and
      // the mirror is the only thing that distinguishes "somebody else's, still
      // there" from "gone". Published ids come from the snapshots directly, so
      // this cannot delete something we have never seen exist.
      for (const id of service.getPublishedIds()) {
        if (localIds.has(id)) continue;
        if (sharedPlacedItemsManager.has(id)) continue;
        if (DEBUG.MULTIPLAYER) debugLog('SharedItems', `Deleting picked-up item ${id}`);
        void service.deleteItem(id);
      }
    };

    return eventBus.on(GameEvent.PLACED_ITEMS_CHANGED, reconcile);
  }, [currentMapId]);

  return { isSharingPlacedItems };
}
