import React, { useState, useEffect, useCallback } from 'react';
import { Z_TOAST, zClass } from '../zIndex';
import { TIMING } from '../constants';
import {
  QUICK_BAR_HEIGHT_PX,
  TOUCH_BOTTOM_GAP_PX,
  getTouchLayout,
  quickBarLeft,
  rightClusterFootprint,
  type TouchLayout,
} from '../utils/touchLayout';
import GameIcon from './GameIcon';

export interface ToastMessage {
  id: number;
  message: string;
  type: 'info' | 'warning' | 'error' | 'success';
}

interface ToastProps {
  messages: ToastMessage[];
  onDismiss: (id: number) => void;
  isTouchDevice?: boolean;
  /** Touch: where the D-pad is, so messages sit between it and the chat button. */
  touchLayout?: TouchLayout;
}

/** An older message makes way rather than a pile building up. */
const MAX_VISIBLE = 2;
/** Space between the quick slot bar and the message above it. */
const GAP_ABOVE_BAR_PX = 8;
/** Desktop quick slot bar: 20px up, 48px slots, 8px padding top and bottom. */
const DESKTOP_BAR_TOP_PX = 84;
const FADE_OUT_MS = 250;

const LOOKS: Record<ToastMessage['type'], { icon: string; border: string }> = {
  success: { icon: '🌿', border: '#7a9970' },
  info: { icon: '🌾', border: '#b39b78' },
  warning: { icon: '🌻', border: '#c4a035' },
  error: { icon: '🥀', border: '#a05555' },
};

/** Long enough to read, and no longer: "Found 2 × Coal" need not linger. */
export function toastDuration(message: string): number {
  const reading = TIMING.TOAST_MIN_MS + message.length * TIMING.TOAST_MS_PER_CHARACTER;
  return Math.min(reading, TIMING.TOAST_MAX_MS);
}

/**
 * Short messages about what just happened, in a strip just above the quick
 * slot bar.
 *
 * They used to float over the player's head, which is exactly where the player
 * is looking: they hid the rock being mined and the door being walked through.
 */
const Toast: React.FC<ToastProps> = ({
  messages,
  onDismiss,
  isTouchDevice = false,
  touchLayout = getTouchLayout(Infinity),
}) => {
  // Track one dismiss timer per message id so a newly-arriving toast doesn't
  // reset the countdown for toasts that are already on screen.
  const timersRef = React.useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    const timers = timersRef.current;
    const currentIds = new Set(messages.map((msg) => msg.id));

    messages.forEach((msg) => {
      if (!timers.has(msg.id)) {
        const timer = setTimeout(() => {
          timers.delete(msg.id);
          onDismiss(msg.id);
        }, toastDuration(msg.message));
        timers.set(msg.id, timer);
      }
    });

    timers.forEach((timer, id) => {
      if (!currentIds.has(id)) {
        clearTimeout(timer);
        timers.delete(id);
      }
    });
  }, [messages, onDismiss]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  if (messages.length === 0) return null;

  return (
    <div
      role="status"
      className={`${zClass(Z_TOAST)} fixed flex flex-col items-center gap-1 pointer-events-none`}
      style={
        isTouchDevice
          ? {
              bottom: `calc(${TOUCH_BOTTOM_GAP_PX + QUICK_BAR_HEIGHT_PX + GAP_ABOVE_BAR_PX}px + env(safe-area-inset-bottom, 0px))`,
              left: `calc(${quickBarLeft(touchLayout)}px + env(safe-area-inset-left, 0px))`,
              right: `calc(${rightClusterFootprint(touchLayout.tier).width}px + env(safe-area-inset-right, 0px))`,
            }
          : { bottom: DESKTOP_BAR_TOP_PX + GAP_ABOVE_BAR_PX, left: 16, right: 16 }
      }
    >
      {messages.map((msg) => (
        <div
          key={msg.id}
          className="flex items-center gap-2 px-3 py-1 rounded-full border-2 max-w-md"
          style={{
            background: 'linear-gradient(135deg, #f5f0e1, #e8dcc8)',
            borderColor: LOOKS[msg.type].border,
            color: '#4a3426',
            fontFamily: 'Georgia, "Times New Roman", serif',
            fontSize: 14,
            lineHeight: 1.3,
            boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
            animation: `toast-in 0.2s ease-out, toast-out ${FADE_OUT_MS}ms ease-in ${toastDuration(msg.message) - FADE_OUT_MS}ms forwards`,
          }}
        >
          <GameIcon icon={LOOKS[msg.type].icon} size={16} className="shrink-0" />
          <span>{msg.message}</span>
        </div>
      ))}
      <style>{`
        @keyframes toast-in { from { opacity: 0; transform: translateY(6px); } }
        @keyframes toast-out { to { opacity: 0; } }
      `}</style>
    </div>
  );
};

/**
 * Hook for managing toast messages
 */
export function useToast() {
  const [messages, setMessages] = useState<ToastMessage[]>([]);
  const idCounter = React.useRef(0);

  const showToast = useCallback((message: string, type: ToastMessage['type'] = 'info') => {
    setMessages((prev) => {
      // Don't add duplicate if same message already visible
      if (prev.some((msg) => msg.message === message)) {
        return prev;
      }
      const id = idCounter.current++;
      return [...prev, { id, message, type }].slice(-MAX_VISIBLE);
    });
  }, []);

  const dismissToast = useCallback((id: number) => {
    setMessages((prev) => prev.filter((msg) => msg.id !== id));
  }, []);

  return { messages, showToast, dismissToast };
}

export default Toast;
