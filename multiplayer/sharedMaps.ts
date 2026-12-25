/**
 * Which maps players share.
 *
 * One predicate, used by every shared-world system (presence, chat, NPC speech,
 * placed items) so they can never disagree about where other people exist.
 *
 * Three kinds of map qualify:
 *
 *  1. **Named maps** — the outdoor spaces and public interiors in
 *     `MULTIPLAYER.SHARED_MAPS`, including Mum's house. The personal garden stays private.
 *
 *  2. **The daily procedural maps** — `forest_<seed>`, `cave_<seed>` and
 *     `lava_<seed>`. These used to be excluded because a `Date.now()` seed made
 *     every entry a fresh world, so two friends walking into "the forest"
 *     together landed in different forests. The seed is now
 *     `hash(kind:totalDays:depth)` (see `maps/index.ts`) and the generators are
 *     deterministic (`tests/proceduralDeterminism.test.ts`), so the id itself
 *     identifies one specific world that everybody reconstructs identically —
 *     which is exactly what a presence room key has to be.
 *
 *  3. **The magic shop**, `shop_<seed>`. Its exit leads back to the forest or mine
 *     it was entered from, so its seed is made from that map's id
 *     (`magicShopSeed()` in `maps/index.ts`): friends who go in from the same
 *     place meet, and all of them leave to that same place.
 */

import { MULTIPLAYER } from '../constants';

/**
 * Procedural map ids that rotate on a daily seed and are therefore the same
 * world for everyone. Anchored so nothing else can match.
 */
const DAILY_PROCEDURAL_MAP_ID = /^(forest|cave|lava|shop)_\d+$/;

/**
 * Rooms where each player has their own furniture. Friends still meet there, but
 * everyone sees their own things and nobody can move anyone else's.
 *
 * The bedroom is "your room" to every player, yet it is one map: sharing its
 * furniture put a second starter bed on top of a player's own, and let anyone
 * rearrange anyone's room.
 */
const OWN_FURNITURE_MAPS: ReadonlySet<string> = new Set(['home_upstairs']);

/** True when what is put down on this map is the same for everyone. */
export function sharesFurniture(mapId: string): boolean {
  return isSharedMap(mapId) && !OWN_FURNITURE_MAPS.has(mapId);
}

/** True when other players should be visible and audible on this map. */
export function isSharedMap(mapId: string): boolean {
  return MULTIPLAYER.SHARED_MAPS.has(mapId) || DAILY_PROCEDURAL_MAP_ID.test(mapId);
}
