/** The buttons of the mine lift or a waystone: one for each stop the player has reached. */
import React, { useEffect, useRef } from 'react';
import { gameState } from '../GameState';
import type { TravelBy } from '../utils/EventBus';
import { mineLift } from '../utils/mineLift';
import { waystone } from '../utils/waystone';
import { Z_MODAL, zClass } from '../zIndex';

interface TravelStopsProps {
  by: TravelBy;
  onTravel: (depth: number) => void;
  onClose: () => void;
}

const LOOKS = {
  lift: {
    travel: mineLift,
    here: () => gameState.getCaveDepth(),
    name: 'Mine lift',
    question: '{question}',
    unit: 'level',
    panel: 'linear-gradient(135deg, #6b4526, #4f3119)',
    edge: '#2e1b0d',
    leave: { background: '#3a2414', borderColor: '#8a6238' },
  },
  waystone: {
    travel: waystone,
    here: () => gameState.getForestDepth(),
    name: 'Waystone',
    question: 'How far into the forest?',
    unit: 'stretch',
    panel: 'linear-gradient(135deg, #3f6152, #27413a)',
    edge: '#15271f',
    leave: { background: '#1d332b', borderColor: '#7fb59c' },
  },
};

const TravelStops: React.FC<TravelStopsProps> = ({ by, onTravel, onClose }) => {
  const { travel, here: whereNow, name, question, unit, panel, edge, leave } = LOOKS[by];
  const currentDepth = whereNow();
  const panelRef = useRef<HTMLDivElement>(null);

  // The game listens for keys on the window. Take them first, or walking and
  // the action key carry on behind the panel.
  useEffect(() => {
    panelRef.current?.querySelector<HTMLButtonElement>('button:enabled')?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  return (
    <div
      data-game-ui
      className={`fixed inset-0 flex items-center justify-center p-3 pointer-events-auto ${zClass(Z_MODAL)}`}
      style={{ background: 'rgba(12, 9, 18, 0.7)' }}
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-label={name}
        className="flex flex-col gap-3 rounded-2xl border-4 p-4 w-full max-w-sm max-h-full"
        style={{
          background: panel,
          borderColor: edge,
          color: '#f5efe0',
          fontFamily: 'Georgia, "Times New Roman", serif',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-xl font-bold text-center">{question}</h2>
        <div className="flex flex-wrap justify-center gap-2 overflow-y-auto min-h-0 p-3">
          {travel.available().map((depth) => {
            const here = depth === currentDepth;
            return (
              <button
                key={depth}
                disabled={here}
                aria-label={`${unit} ${depth}${here ? ', you are here' : ''}`}
                onClick={() => onTravel(depth)}
                className="w-14 h-14 shrink-0 rounded-full border-2 text-lg font-bold transition-transform enabled:hover:scale-105 enabled:active:scale-95"
                style={{
                  background: here
                    ? 'radial-gradient(circle at 35% 30%, #fff1b8, #f0b63c)'
                    : 'radial-gradient(circle at 35% 30%, #f5f0e1, #cdb78f)',
                  borderColor: here ? '#ffe28a' : edge,
                  boxShadow: here ? '0 0 12px #f0b63c' : '0 2px 4px rgba(0,0,0,0.4)',
                  color: '#4a3426',
                }}
              >
                {depth}
              </button>
            );
          })}
        </div>
        <p className="text-sm text-center" style={{ color: '#e8d5b0' }}>
          Reach {unit} {travel.next()} on foot to open the next stop.
        </p>
        <button
          onClick={onClose}
          className="self-center px-5 rounded-full border-2"
          style={{ minHeight: 44, ...leave }}
        >
          Stay here
        </button>
      </div>
    </div>
  );
};

export default TravelStops;
