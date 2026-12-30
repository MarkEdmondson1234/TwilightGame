import React, { useState, useEffect, useRef } from 'react';
import { useGameState } from '../hooks/useGameState';
import { TOUCH_HUD_SIZE_PX, TOUCH_HUD_TOP_PX, type TouchLayoutTier } from '../utils/touchLayout';
import { TimeManager, TimeOfDay, type GameTime } from '../utils/TimeManager';
import { eventBus, GameEvent } from '../utils/EventBus';
import { Z_HUD, zClass } from '../zIndex';
import { getItem } from '../data/items';
import { gameState } from '../GameState';
import { WATERING_CAN } from '../constants';
import { resolveIcon, isImageIcon } from '../utils/iconMap';
import AnalogClock from './AnalogClock';
import PotionEffectIndicator from './PotionEffectIndicator';
import SundialClock from './SundialClock';

/**
 * Format milliseconds into a human-readable time string
 */
function formatTimeRemaining(ms: number): string {
  if (ms <= 0) return '0:00';
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

interface HUDProps {
  compact?: boolean;
  tier?: TouchLayoutTier;
  /** Name of the current map, shown top-right. A prop, not a manager read, so the memo below sees map changes. */
  mapName: string;
  /** Currently selected item ID (or null if nothing selected) */
  selectedItemId?: string | null;
  /** Quantity of selected item (for display) */
  selectedItemQuantity?: number;
}

/**
 * Memoised: App commits ~10 times a second while the player walks, and the two
 * SVG clocks below were the most expensive thing in every one of those commits
 * (PERFORMANCE_MOBILE_PLAN.md §5 M10). Everything the HUD shows arrives as a
 * primitive prop, a selected game-state field, or its own 1 Hz clock, so it
 * renders when one of those changes and not otherwise.
 */
const HUD: React.FC<HUDProps> = ({
  mapName,
  selectedItemId,
  selectedItemQuantity,
  compact = false,
  tier = 'regular',
}) => {
  const grouped = compact && tier !== 'regular';
  const tiny = compact && tier === 'tiny';
  const [expanded, setExpanded] = useState(false);
  const gold = useGameState((s) => s.gold);
  const forestDepth = useGameState((s) => s.forestDepth);
  // The lava levels are still inside the mines, but their names say how deep they are.
  const caveDepth = useGameState((s) => (s.lavaDepth > 0 ? 0 : s.caveDepth));
  // Same fallback as gameState.getWaterLevel(), read as a selector so a
  // watering action re-renders this and a stamina commit does not.
  const waterLevel = useGameState((s) => s.wateringCan?.currentLevel ?? WATERING_CAN.CAPACITY);
  const [currentTime, setCurrentTime] = useState<GameTime>(TimeManager.getCurrentTime());
  const [movementEffect, setMovementEffect] = useState(gameState.getMovementEffect());
  const [movementTimeRemaining, setMovementTimeRemaining] = useState(0);
  const [cloudSyncGlow, setCloudSyncGlow] = useState(false);
  const glowTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Listen for cloud sync events to show magic pulse on clock
  useEffect(() => {
    const unsubStart = eventBus.on(GameEvent.CLOUD_SYNC_STARTED, () => {
      setCloudSyncGlow(true);
      // Clear any existing timer
      if (glowTimerRef.current) clearTimeout(glowTimerRef.current);
    });
    const unsubEnd = eventBus.on(GameEvent.CLOUD_SYNC_COMPLETED, () => {
      // Keep the glow for a moment after completion, then fade
      glowTimerRef.current = setTimeout(() => {
        setCloudSyncGlow(false);
        glowTimerRef.current = null;
      }, 1500);
    });
    return () => {
      unsubStart();
      unsubEnd();
      if (glowTimerRef.current) clearTimeout(glowTimerRef.current);
    };
  }, []);

  // Update time every second
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(TimeManager.getCurrentTime());

      // Update movement effect status
      const effect = gameState.getMovementEffect();
      setMovementEffect(effect);
      if (effect) {
        setMovementTimeRemaining(effect.expiresAt - Date.now());
      } else {
        setMovementTimeRemaining(0);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // Get the selected item details
  const selectedItemDef = selectedItemId ? getItem(selectedItemId) : null;

  const clocks = (
    <>
      {/* Analog Clock (hours/minutes with rotating hands) */}
      <div
        className="relative rounded-full shrink-0"
        style={
          cloudSyncGlow
            ? {
                animation: 'cloudSyncPulse 1.2s ease-in-out infinite',
                filter: 'drop-shadow(0 0 6px rgba(147, 130, 220, 0.8))',
              }
            : undefined
        }
      >
        <AnalogClock currentTime={currentTime} size={compact ? 36 : 70} />
      </div>

      {/* Sundial Calendar (date/season) */}
      <div className="shrink-0">
        <SundialClock currentTime={currentTime} size={compact ? 36 : 70} />
      </div>
    </>
  );

  return (
    <>
      {/* Top-left: Wallet + Equipped Item */}
      <div
        className={`absolute left-2 ${zClass(Z_HUD)} pointer-events-none flex items-start gap-2`}
        style={{
          top: 'calc(8px + env(safe-area-inset-top, 0px))',
          left: 'max(8px, env(safe-area-inset-left))',
          maxWidth: grouped ? 'calc(50% - 144px)' : compact ? 'calc(50% - 100px)' : undefined,
          flexWrap: compact ? 'wrap' : undefined,
        }}
      >
        {/* Floating Wallet - Gold display */}
        {!tiny && (
          <div className="relative">
            <img
              src="/TwilightGame/assets-optimized/ui/wallet.png"
              alt="Gold"
              className={`${compact ? 'w-11 h-11' : 'w-[70px] h-[70px] sm:w-[88px] sm:h-[88px]'} drop-shadow-lg`}
            />
            <div
              className="absolute inset-0 flex items-center justify-center"
              style={{ paddingTop: '5px' }}
            >
              <span
                className="text-lg sm:text-xl font-bold text-yellow-300"
                style={{
                  textShadow:
                    '2px 2px 4px rgba(0,0,0,0.8), -1px -1px 2px rgba(0,0,0,0.8), 1px -1px 2px rgba(0,0,0,0.8), -1px 1px 2px rgba(0,0,0,0.8)',
                }}
              >
                {gold}
              </span>
            </div>
          </div>
        )}

        {/* Equipped Item Display - only show when item is selected */}
        {selectedItemDef && (
          <div className="bg-black/60 p-2 rounded-lg border border-slate-700 flex items-center gap-2 self-center">
            {selectedItemDef.image ? (
              <img
                src={selectedItemDef.image}
                alt={selectedItemDef.displayName}
                className="w-8 h-8 sm:w-10 sm:h-10 object-contain"
                style={{ imageRendering: 'auto' }}
              />
            ) : (
              (() => {
                const resolved = resolveIcon(selectedItemDef.icon || '📦');
                return isImageIcon(resolved) ? (
                  <img
                    src={resolved}
                    alt={selectedItemDef.displayName}
                    className="w-8 h-8 sm:w-10 sm:h-10 object-contain"
                    style={{ imageRendering: 'auto' }}
                  />
                ) : (
                  <span className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center text-2xl sm:text-3xl">
                    {resolved}
                  </span>
                );
              })()
            )}
            <div className="flex flex-col">
              <span
                className="text-xs sm:text-sm font-bold text-white truncate max-w-[80px]"
                style={{
                  textShadow: '1px 1px 2px rgba(0,0,0,0.8)',
                }}
              >
                {selectedItemDef.displayName}
              </span>
              {selectedItemQuantity !== undefined && selectedItemQuantity > 1 && (
                <span className="text-xs text-slate-300">x{selectedItemQuantity}</span>
              )}
              {/* Water level for watering can */}
              {selectedItemId === 'tool_watering_can' && (
                <span className="text-xs text-cyan-300">
                  💧 {waterLevel}/{WATERING_CAN.CAPACITY}
                </span>
              )}
            </div>
          </div>
        )}

        {/* Timed potion effects (Beast Tongue, Beastward, Revealing) */}
        <PotionEffectIndicator />

        {/* Movement Effect Indicator (Floating/Flying) */}
        {movementEffect && movementTimeRemaining > 0 && (
          <div
            className="bg-black/60 px-3 py-2 rounded-lg border self-center"
            style={{
              borderColor: movementEffect.mode === 'flying' ? '#fbbf24' : '#22d3ee',
              boxShadow:
                movementEffect.mode === 'flying'
                  ? '0 0 10px rgba(251, 191, 36, 0.5)'
                  : '0 0 10px rgba(34, 211, 238, 0.5)',
            }}
          >
            <div className="flex items-center gap-2">
              <span className="text-lg">{movementEffect.mode === 'floating' ? '🪶' : '🦅'}</span>
              <div className="flex flex-col">
                <span
                  className="text-xs font-bold"
                  style={{
                    color: movementEffect.mode === 'flying' ? '#fbbf24' : '#22d3ee',
                    textShadow: '1px 1px 2px rgba(0,0,0,0.8)',
                  }}
                >
                  {movementEffect.mode === 'floating' ? 'Floating' : 'Flying'}
                </span>
                <span className="text-xs text-white">
                  {formatTimeRemaining(movementTimeRemaining)}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right HUD Panel - Clock, calendar, and location */}
      <div
        className={`absolute right-16 sm:right-20 ${zClass(Z_HUD)} pointer-events-none`}
        style={{
          top: `calc(${TOUCH_HUD_TOP_PX}px + env(safe-area-inset-top, 0px))`,
          ...(compact
            ? {
                left: '50%',
                right: 'auto',
                transform: 'translateX(-50%)',
                width: '260px',
                maxWidth: 'calc(100vw - 300px)',
              }
            : { right: 'calc(168px + env(safe-area-inset-right, 0px))' }),
        }}
      >
        {grouped ? (
          <button
            data-game-ui
            aria-expanded={expanded}
            onClick={() => setExpanded((open) => !open)}
            className="pointer-events-auto mx-auto flex max-w-full items-center gap-2 rounded-full border-2 border-[#8b7355] bg-[#f5f0e1] px-3 font-serif text-xs font-bold text-[#5a4636] shadow-md"
            style={{ height: TOUCH_HUD_SIZE_PX }}
          >
            <span className="truncate">{mapName}</span>
            {(forestDepth > 0 || caveDepth > 0) && <span>· {forestDepth || caveDepth}</span>}
            {expanded ? clocks : (
              <span className="whitespace-nowrap">
                {currentTime.hour}:{String(currentTime.minute).padStart(2, '0')}{' '}
                {currentTime.timeOfDay === TimeOfDay.NIGHT ? '☾' : '☀'}
              </span>
            )}
            {tiny && <span aria-label="Gold" className="whitespace-nowrap">🪙 {gold}</span>}
          </button>
        ) : (
          <div className={`flex items-start gap-2 ${compact ? 'justify-center items-center' : ''}`}>
            {/* Location info to the left of clocks (cottagecore styled) */}
            <div
              className={
                compact
                  ? 'px-2 py-1 rounded-lg min-w-0 text-center self-center'
                  : 'px-3 py-2 rounded-lg mt-2'
              }
              style={{
                background: 'linear-gradient(135deg, #f5f0e1, #e8dcc8)',
                border: '2px solid #8b7355',
                boxShadow: '0 2px 6px rgba(0,0,0,0.15), inset 0 1px 0 rgba(255,255,255,0.5)',
              }}
            >
              <p
                className={`${compact ? 'text-[11px] truncate' : 'text-xs whitespace-nowrap'} font-serif font-bold`}
                title={mapName}
                style={{ color: '#5a4636' }}
              >
                {mapName}
                {compact && (forestDepth > 0 || caveDepth > 0)
                  ? ` · ${forestDepth || caveDepth}`
                  : ''}
              </p>
              {!compact && forestDepth > 0 && (
                <p className="text-[10px] font-serif" style={{ color: '#4a7c4a' }}>
                  Depth: {forestDepth}
                </p>
              )}
              {!compact && caveDepth > 0 && (
                <p className="text-[10px] font-serif" style={{ color: '#6b546b' }}>
                  Depth: {caveDepth}
                </p>
              )}
            </div>

            {clocks}
          </div>
        )}
      </div>
    </>
  );
};

export default React.memo(HUD);
