import { useEffect, useState } from 'react';
import { getSyncManager, whenFirebaseSettled, type SaveConflictInfo } from '../firebase/safe';
import { COTTAGE_COLOURS as colours, COTTAGE_FONTS } from '../utils/transitionIcons';
import { Z_SAVE_CONFLICT } from '../zIndex';
import './SaveConflict.css';

function savedWhen(timestamp: number): string {
  const saved = new Date(timestamp);
  const time = saved.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (saved.toDateString() === new Date().toDateString()) return `today at ${time}`;
  return `on ${saved.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })} at ${time}`;
}

/**
 * Asks which game to keep when the same account was played on two devices.
 * Until it is answered this device uploads nothing — see firebase/syncManager.ts.
 */
export default function SaveConflict() {
  const [conflict, setConflict] = useState<SaveConflictInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    void whenFirebaseSettled().then(() => {
      if (!cancelled)
        unsubscribe = getSyncManager().onStateChange((state) => setConflict(state.conflict));
    });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  if (!conflict) return null;

  const choose = async (keep: 'cloud' | 'local') => {
    setBusy(true);
    setError('');
    try {
      await getSyncManager().resolveConflict(keep);
    } catch {
      setError('That did not work. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      data-game-ui
      className="fixed inset-0 flex items-center justify-center p-3 bg-black/50"
      style={{ zIndex: Z_SAVE_CONFLICT }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Which game do you want to keep?"
        className="save-conflict"
        style={{
          background: colours.parchmentLight,
          color: colours.darkBrownText,
          borderColor: colours.warmBrownBorder,
          fontFamily: COTTAGE_FONTS.body,
        }}
      >
        <strong>Which game do you want to keep?</strong>
        <p>
          You also played on another device. That game was saved {savedWhen(conflict.cloudSavedAt)}.
          The one you don’t choose will be lost.
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="save-conflict-actions">
          <button disabled={busy} onClick={() => void choose('cloud')}>
            Use the other device’s game
          </button>
          <button disabled={busy} onClick={() => void choose('local')}>
            Keep this one
          </button>
        </div>
      </div>
    </div>
  );
}
