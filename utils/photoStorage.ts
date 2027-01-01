import type { GameState } from '../state/types';
import type { Photo } from '../types';
import { PHOTO_PREFIX, removeProgress, writeProgress } from './localProgress';

// Old saves and portable exports carry the image inline. The camera gives each
// exposure an immutable ID, even when its name or location changes.
export type StoredPhoto = Omit<Photo, 'dataUrl'> & { dataUrl?: string };
export type StoredItem = Omit<GameState['inventory']['items'][number], 'photoData'> & {
  photoData?: StoredPhoto;
};

export function splitPhotos(state: GameState, store?: (photo: Photo) => boolean) {
  const images = new Map<string, string>();
  function separate(photo: Photo): StoredPhoto {
    if (store && !store(photo)) return photo;
    const { dataUrl, ...metadata } = photo;
    images.set(metadata.id, dataUrl);
    return metadata;
  }
  const items = state.inventory.items.map((item) =>
    item.photoData ? { ...item, photoData: separate(item.photoData) } : item
  );
  const albumPhotos = state.photography?.albumPhotos.map(separate);
  return { items, albumPhotos, images };
}

export function restorePhotos(
  items: StoredItem[],
  albumPhotos: StoredPhoto[] | undefined,
  read: (id: string) => string
): { items: GameState['inventory']['items']; photography: GameState['photography'] } {
  function resolve(photo: StoredPhoto): Photo {
    return { ...photo, dataUrl: photo.dataUrl || read(photo.id) };
  }
  return {
    items: items.map(({ photoData, ...item }) =>
      photoData ? { ...item, photoData: resolve(photoData) } : item
    ),
    photography: albumPhotos && { albumPhotos: albumPhotos.map(resolve) },
  };
}

/** One instance per local save. Only the last successful flush owns the keys. */
export class LocalPhotoStore {
  private saved = new Map<string, string>();

  open(state: GameState): boolean {
    const restored = restorePhotos(state.inventory.items, state.photography?.albumPhotos, (id) => {
      const data = localStorage.getItem(PHOTO_PREFIX + id) ?? '';
      this.saved.set(id, data);
      return data;
    });
    state.inventory.items = restored.items;
    state.photography = restored.photography;
    return (
      restored.items.some((item) => item.photoData && !this.saved.has(item.photoData.id)) ||
      !!restored.photography?.albumPhotos.some((photo) => !this.saved.has(photo.id))
    );
  }

  save(state: GameState, commit: (json: string) => void): void {
    // Migrate independently. A nearly full device may only have room to move
    // some images before replacing the old save frees space for the others.
    const { items, albumPhotos, images } = splitPhotos(state, ({ id, dataUrl }) => {
      if (this.saved.get(id) === dataUrl) return true;
      try {
        writeProgress(PHOTO_PREFIX + id, dataUrl);
        return localStorage.getItem(PHOTO_PREFIX + id) === dataUrl;
      } catch {
        return false;
      }
    });
    commit(
      JSON.stringify({
        ...state,
        inventory: { ...state.inventory, items },
        photography: albumPhotos && { ...state.photography, albumPhotos },
      })
    );
    // A transfer between bag and album can involve two manager notifications.
    // Only prune once the combined state is safely on disk.
    for (const id of this.saved.keys()) {
      if (!images.has(id)) removeProgress(PHOTO_PREFIX + id);
    }
    this.saved = images;
  }
}
