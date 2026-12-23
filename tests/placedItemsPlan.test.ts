/** @vitest-environment node */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { planPlacedItems } from '../multiplayer/placedItemsPlan';
import {
  MAX_PICTURE_ATTEMPTS,
  PICTURE_RETRY_MS,
  PlacedItemPictures,
} from '../multiplayer/placedItemPictures';
import { sharedPlacedItemsManager, toPublishablePayload } from '../multiplayer/sharedPlacedItems';
import type { PlacedItem } from '../types';

const PICTURE = 'data:image/webp;base64,AAAA';
const wreath = (over: Partial<PlacedItem> = {}): PlacedItem => ({
  id: 'wreath-1',
  itemId: 'decoration_wreath_fine',
  mapId: 'village',
  position: { x: 10, y: 20 },
  image: '/wreath.png',
  paintingId: 'art-1',
  timestamp: 1,
  permanent: true,
  ...over,
});

describe('our own items against the shared world', () => {
  const plan = (local: PlacedItem, world?: PlacedItem) => {
    const { publish, changed, pickedUp } = planPlacedItems([local], () => world);
    return { publish: publish.length, changed: changed.length, pickedUp: pickedUp.length };
  };

  it('sends what the world never got, such as a wreath hung while signed out', () => {
    expect(plan(wreath())).toEqual({ publish: 1, changed: 0, pickedUp: 0 });
  });
  it('does not bring back what somebody picked up while we were away', () => {
    expect(plan(wreath({ wasShared: true }))).toEqual({ publish: 0, changed: 0, pickedUp: 1 });
  });
  it('notices a move, but not a difference only we can see', () => {
    expect(plan(wreath({ position: { x: 1, y: 1 } }), wreath()).changed).toBe(1);
    expect(plan(wreath({ customImage: PICTURE, wasShared: true }), wreath()).changed).toBe(0);
  });
  it('does not send food that has already gone off', () => {
    expect(plan(wreath({ permanent: false })).publish).toBe(0);
  });
  it('keeps the note about sharing to ourselves', () => {
    expect(toPublishablePayload(wreath({ wasShared: true }))).not.toHaveProperty('wasShared');
  });
});

describe("pictures for other players' wreaths", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    sharedPlacedItemsManager.setMap(null);
  });
  const enterVillage = (...items: PlacedItem[]) => {
    sharedPlacedItemsManager.setMap(null);
    sharedPlacedItemsManager.setMap('village');
    items.forEach((item) => sharedPlacedItemsManager.apply(item));
  };
  const pictureOf = (id = 'wreath-1') => sharedPlacedItemsManager.get(id)?.customImage;

  it('come back every time you return through a door, for every item that shares one', async () => {
    const load = vi.fn(async () => ({ dataUrl: PICTURE, reason: 'shared' as const }));
    const pictures = new PlacedItemPictures({ load, onArrived: vi.fn(), onGivenUp: vi.fn() });
    for (let visit = 0; visit < 3; visit++) {
      enterVillage(wreath(), wreath({ id: 'wreath-2' }));
      pictures.fetchMissing();
      await vi.advanceTimersByTimeAsync(0);
      expect([pictureOf(), pictureOf('wreath-2')], `visit ${visit}`).toEqual([PICTURE, PICTURE]);
    }
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('stay up when the item is moved', () => {
    enterVillage(wreath({ customImage: PICTURE }));
    sharedPlacedItemsManager.apply(wreath({ position: { x: 3, y: 3 } }));
    expect(pictureOf()).toBe(PICTURE);
    sharedPlacedItemsManager.apply(wreath({ paintingId: 'art-2' }));
    expect(pictureOf()).toBeUndefined();
  });

  it('are asked for again after a miss, a few times, and then reported once', async () => {
    const load = vi.fn(async () => ({ dataUrl: null, reason: 'missing' as const }));
    const onGivenUp = vi.fn();
    const pictures = new PlacedItemPictures({ load, onArrived: vi.fn(), onGivenUp });
    enterVillage(wreath());
    pictures.fetchMissing();
    await vi.advanceTimersByTimeAsync(PICTURE_RETRY_MS * 10);
    expect(load).toHaveBeenCalledTimes(MAX_PICTURE_ATTEMPTS + 1);
    expect(onGivenUp).toHaveBeenCalledTimes(1);
  });
});
