/**
 * Pictures for other players' wreaths, paintings and photos.
 *
 * A shared item carries only its `paintingId`; the picture is fetched from the
 * shared picture store. The mirror is emptied on every map change, so an item
 * seen again needs its picture put back every time: a "fetched already" note
 * kept for the whole session left every wreath bare once you had been through a
 * door. The only thing remembered here is what is being fetched right now.
 */
import type { PlacedItem } from '../types';
import type { PaintingLoadOutcome, PaintingLoadReason } from '../utils/paintingImageService';
import { sharedPlacedItemsManager } from './sharedPlacedItems';

/**
 * A picture can be missing for reasons that fix themselves: its maker is still
 * uploading it, or a moment without signal. Bounded, so one that is truly gone
 * does not become an endless loop.
 */
export const MAX_PICTURE_ATTEMPTS = 3;
export const PICTURE_RETRY_MS = 5000;

interface PictureFetcherOptions {
  load: (paintingId: string) => Promise<PaintingLoadOutcome>;
  /** At least one item now has its picture. */
  onArrived: () => void;
  /** Out of attempts: the item is drawn as its plain icon. Called once per picture. */
  onGivenUp: (item: PlacedItem, reason: PaintingLoadReason) => void;
}

export class PlacedItemPictures {
  private fetching = new Set<string>();
  private failures = new Map<string, number>();
  private stopped = false;

  constructor(private readonly options: PictureFetcherOptions) {}

  /** Fetch the picture of every mirrored item that is without one. */
  fetchMissing(): void {
    if (this.stopped) return;
    for (const item of this.bare()) {
      if (!this.fetching.has(item.paintingId!)) void this.fetch(item);
    }
  }

  stop(): void {
    this.stopped = true;
  }

  private bare(): PlacedItem[] {
    const mapId = sharedPlacedItemsManager.getMapId();
    if (!mapId) return [];
    return sharedPlacedItemsManager
      .getItems(mapId)
      .filter((item) => item.paintingId && !item.customImage?.startsWith('data:'));
  }

  private async fetch(item: PlacedItem): Promise<void> {
    const paintingId = item.paintingId!;
    this.fetching.add(paintingId);
    const { dataUrl, reason } = await this.options.load(paintingId);
    this.fetching.delete(paintingId);
    if (this.stopped) return;

    if (!dataUrl) {
      const failures = (this.failures.get(paintingId) ?? 0) + 1;
      this.failures.set(paintingId, failures);
      if (failures <= MAX_PICTURE_ATTEMPTS) {
        setTimeout(() => this.fetchMissing(), PICTURE_RETRY_MS);
      } else if (failures === MAX_PICTURE_ATTEMPTS + 1) {
        this.options.onGivenUp(item, reason);
      }
      return;
    }

    this.failures.delete(paintingId);
    // Ask the mirror again: items may have moved or gone, and two can share a picture.
    const waiting = this.bare().filter((other) => other.paintingId === paintingId);
    for (const other of waiting) sharedPlacedItemsManager.apply({ ...other, customImage: dataUrl });
    if (waiting.length > 0) this.options.onArrived();
  }
}
