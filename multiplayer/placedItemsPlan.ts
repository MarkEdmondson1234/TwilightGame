/**
 * What to do about our own placed items when we compare them with the shared
 * world. Pure, so every case can be tested.
 *
 * An item of ours that the world does not have is one of two things, and mixing
 * them up either hides it from everyone or brings back furniture a friend took
 * away. `wasShared` on the item tells them apart: it is set only once the server
 * has confirmed the item.
 */
import type { PlacedItem } from '../types';
import { shouldDecay } from '../utils/itemDecayManager';

export interface PlacedItemsPlan {
  /** Never reached the world: send it. */
  publish: PlacedItem[];
  /** In the world, but not the same: `ours` was just changed here, or `theirs` elsewhere. */
  changed: Array<{ ours: PlacedItem; theirs: PlacedItem }>;
  /** Was in the world and is not any more: somebody picked it up. */
  pickedUp: string[];
}

/** Has anything the other players would notice changed? */
function differs(a: PlacedItem, b: PlacedItem): boolean {
  return (
    a.itemId !== b.itemId ||
    a.position.x !== b.position.x ||
    a.position.y !== b.position.y ||
    a.image !== b.image ||
    a.paintingId !== b.paintingId ||
    // With a paintingId the picture travels separately, so its absence is no change.
    (!a.paintingId && a.customImage !== b.customImage) ||
    a.customScale !== b.customScale ||
    a.rotation !== b.rotation
  );
}

export function planPlacedItems(
  local: PlacedItem[],
  inWorld: (id: string) => PlacedItem | undefined
): PlacedItemsPlan {
  const plan: PlacedItemsPlan = { publish: [], changed: [], pickedUp: [] };
  for (const item of local) {
    const shared = inWorld(item.id);
    if (shared) {
      if (differs(item, shared)) plan.changed.push({ ours: item, theirs: shared });
    } else if (item.wasShared) {
      plan.pickedUp.push(item.id);
    } else if (!shouldDecay(item)) {
      plan.publish.push(item);
    }
  }
  return plan;
}
