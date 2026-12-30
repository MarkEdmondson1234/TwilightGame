type ZoomPreferences = Partial<Record<'world' | 'interior', number>>;
const storageKey = 'twilight.camera.zoom';

export function readZoomPreferences(): ZoomPreferences {
  const preferences: ZoomPreferences = {};
  try {
    const saved = JSON.parse(window.localStorage.getItem(storageKey) ?? '{}');
    for (const key of ['world', 'interior'] as const) {
      const value = saved?.[key];
      if (Number.isFinite(value) && value > 0) preferences[key] = value;
    }
  } catch {
    // Storage can be blocked or contain an incomplete value.
  }
  return preferences;
}

export function saveZoomPreferences(preferences: ZoomPreferences): void {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(preferences));
  } catch {
    // Keep the session's camera choices even when storage is unavailable.
  }
}
