import { useEffect, useState } from 'react';
import { TIMING } from '../constants';

/** One timer for both controls. Holding a direction still counts as activity. */
export function useTouchIdle(enabled: boolean): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let timer: number;
    const schedule = () => {
      timer = window.setTimeout(() => setIdle(true), TIMING.TOUCH_IDLE_MS);
    };
    const wake = (event: TouchEvent) => {
      window.clearTimeout(timer);
      setIdle(false);
      if (!event.touches.length) schedule();
    };
    const events = ['touchstart', 'touchend', 'touchcancel'] as const;
    schedule();
    for (const event of events) {
      window.addEventListener(event, wake, { passive: true, capture: true });
    }
    return () => {
      window.clearTimeout(timer);
      for (const event of events) window.removeEventListener(event, wake, true);
      setIdle(false);
    };
  }, [enabled]);
  return enabled && idle;
}

export const idleControlStyle = { opacity: 0.4, transition: 'opacity 300ms ease' };
