/**
 * EventChainPopup - In-game popup for event chain choices
 *
 * Displays the current stage's narrative text and choice buttons,
 * styled to match DialogueBox. Appears when the player triggers a
 * chain stage that requires a decision, supporting both touch/click
 * and keyboard navigation (1-9, Up/Down arrows, Enter/Space, Esc).
 */

import React, { useEffect, useRef } from 'react';
import { Z_DIALOGUE, zClass } from '../zIndex';

interface EventChainPopupProps {
  chainId: string;
  stageText: string;
  choices: Array<{ text: string; next: string }>;
  onChoice: (index: number) => void;
  onDismiss: () => void;
}

export const EventChainPopup: React.FC<EventChainPopupProps> = ({
  chainId,
  stageText,
  choices,
  onChoice,
  onDismiss,
}) => {
  // A single choice is narration ("Goodbye, little one"), not a decision —
  // there is nothing to decide later, and dismissing it would leave the chain
  // stuck one click short of its ending.
  const canDismiss = choices.length > 1;
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      buttonRefs.current[0]?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [chainId, stageText]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (canDismiss) {
          e.preventDefault();
          onDismiss();
        }
        return;
      }

      if (e.key >= '1' && e.key <= '9') {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < choices.length) {
          e.preventDefault();
          e.stopPropagation();
          onChoice(idx);
        }
        return;
      }

      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && choices.length > 0) {
        e.preventDefault();
        e.stopPropagation();
        const currentIndex = buttonRefs.current.findIndex((btn) => btn === document.activeElement);
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        const nextIndex =
          currentIndex < 0 ? 0 : (currentIndex + delta + choices.length) % choices.length;
        buttonRefs.current[nextIndex]?.focus();
        return;
      }

      // Prevent gameplay keys from firing world transitions or spawn resets behind the popup
      if (e.key === 'e' || e.key === 'E' || e.key === 'r' || e.key === 'R') {
        e.stopPropagation();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [canDismiss, choices.length, onChoice, onDismiss]);

  return (
    <div
      data-game-ui="true"
      role="dialog"
      aria-modal="true"
      aria-label="Quest choice"
      className={`fixed inset-0 ${zClass(Z_DIALOGUE)} overflow-hidden pointer-events-none`}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 pointer-events-auto"
        style={{ background: 'rgba(0, 0, 0, 0.4)' }}
        onClick={canDismiss ? onDismiss : undefined}
      />

      {/* Popup card */}
      <div
        className="absolute pointer-events-auto"
        style={{
          left: '50%',
          bottom: '8%',
          transform: 'translateX(-50%)',
          width: 'min(92vw, 600px)',
        }}
      >
        <div
          className="rounded-xl border border-slate-500 shadow-2xl"
          style={{
            background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.95), rgba(15, 23, 42, 0.95))',
            backdropFilter: 'blur(8px)',
          }}
        >
          {/* Narrative text */}
          <div
            className="px-6 pt-5 pb-4 text-gray-200 leading-relaxed"
            style={{
              fontFamily: 'Georgia, "Times New Roman", serif',
              fontSize: '1rem',
            }}
          >
            {stageText}
          </div>

          {/* Divider */}
          <div className="mx-6 border-t border-slate-600" />

          {/* Choice buttons */}
          <div className="px-6 py-4 flex flex-col gap-2">
            {choices.map((choice, index) => (
              <button
                key={index}
                ref={(el) => {
                  buttonRefs.current[index] = el;
                }}
                type="button"
                onClick={() => onChoice(index)}
                className="min-h-[44px] bg-slate-700 bg-opacity-90 hover:bg-slate-600 active:bg-slate-500 text-gray-100 px-4 py-3 text-sm transition-all rounded-lg border border-slate-500 hover:border-amber-400 focus:border-amber-400 focus:outline-none text-left w-full"
                style={{
                  fontFamily: 'Georgia, "Times New Roman", serif',
                }}
              >
                {choice.text}
              </button>
            ))}
          </div>

          {/* Dismiss hint */}
          {canDismiss && (
            <div
              className="px-6 pb-3 text-xs text-slate-400 text-center"
              style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
            >
              Tap or click outside, or press Esc, to decide later
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
