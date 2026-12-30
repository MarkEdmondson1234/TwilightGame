import React, { useState, useEffect, useRef } from 'react';
import { useGameState } from '../hooks/useGameState';
import { TimeManager, TimeOfDay, type GameTime } from '../utils/TimeManager';
import { eventBus, GameEvent } from '../utils/EventBus';
import { Z_HUD, Z_HUD_MENU_SHEET, zClass } from '../zIndex';
import { getItem } from '../data/items';
import { gameState } from '../GameState';
import { WATERING_CAN } from '../constants';
import { resolveIcon, isImageIcon } from '../utils/iconMap';
import {
  REGULAR_CLOCK_PANEL_WIDTH_PX,
  STATUS_CHIP_HEIGHT_PX,
  STATUS_CHIP_MAX_WIDTH_PX,
  TOUCH_TOP_BAR_TOP_PX,
  TOUCH_TOP_SIDE_PADDING_PX,
  isAggregatedHudTier,
  presenceIndicatorTopPx,
  type TouchLayoutTier,
} from '../utils/touchLayout';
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
  /** Touch height tier: compact and tiny fold location, time and sundial into a single status chip. */
  touchTier?: TouchLayoutTier;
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
  touchTier = 'regular',
}) => {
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
  const [statusExpanded, setStatusExpanded] = useState(false);
  const glowTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const aggregatedTouch = compact && isAggregatedHudTier(touchTier);
  const foldWalletIntoChip = aggregatedTouch && touchTier === 'tiny';

  useEffect(() => {
    if (!aggregatedTouch && statusExpanded) setStatusExpanded(false);
  }, [aggregatedTouch, statusExpanded]);

  useEffect(() => {
    if (!statusExpanded) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setStatusExpanded(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [statusExpanded]);

  // Listen for cloud sync events to show magic pulse on clock
  useEffect(() => {
    const unsubStart = eventBus.on(GameEvent.CLOUD_SYNC_STARTED, () => {
      setCloudSyncGlow(true);
      if (glowTimerRef.current) clearTimeout(glowTimerRef.current);
    });
    const unsubEnd = eventBus.on(GameEvent.CLOUD_SYNC_COMPLETED, () => {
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
  const depth = forestDepth || caveDepth;
  const locationLabel = depth > 0 ? `${mapName} · ${depth}` : mapName;
  const timeLabel = `${currentTime.hour}:${currentTime.minute.toString().padStart(2, '0')}`;
  const skySymbol = currentTime.timeOfDay === TimeOfDay.NIGHT ? '☾' : '☀';

  return (
    <>
      {/* Top-left: Wallet (except on tiny touch, where gold folds into the status chip) + Equipped Item */}
      <div
        className={`absolute ${zClass(Z_HUD)} pointer-events-none flex items-start gap-2`}
        style={{
          top: `calc(${TOUCH_TOP_BAR_TOP_PX}px + env(safe-area-inset-top, 0px))`,
          left: `max(${TOUCH_TOP_SIDE_PADDING_PX}px, env(safe-area-inset-left))`,
          maxWidth: compact ? 'calc(50% - 100px)' : undefined,
          flexWrap: compact ? 'wrap' : undefined,
        }}
      >
        {!foldWalletIntoChip && (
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

      {/* Location, time and calendar: single status chip on compact/tiny touch, full clocks on tablets and desktop */}
      {aggregatedTouch ? (
        <>
          <div
            className={`absolute left-1/2 -translate-x-1/2 ${zClass(Z_HUD)} pointer-events-none flex justify-center`}
            style={{
              top: `calc(${TOUCH_TOP_BAR_TOP_PX}px + env(safe-area-inset-top, 0px))`,
              maxWidth: `min(${STATUS_CHIP_MAX_WIDTH_PX}px, calc(100vw - 128px))`,
            }}
          >
            <button
              type="button"
              data-game-ui
              onClick={() => setStatusExpanded((open) => !open)}
              aria-expanded={statusExpanded}
              aria-haspopup="dialog"
              aria-label={`${locationLabel}, ${timeLabel}, ${currentTime.season} day ${currentTime.day}${
                foldWalletIntoChip ? `, ${gold} gold` : ''
              }`}
              className="no-touch-callout pointer-events-auto max-w-full px-3 rounded-full font-serif font-bold text-xs flex items-center gap-1.5 shadow-md"
              style={{
                height: `${STATUS_CHIP_HEIGHT_PX}px`,
                background: 'linear-gradient(135deg, #f5f0e1, #e8dcc8)',
                border: statusExpanded ? '2px solid #8b6914' : '2px solid #8b7355',
                color: '#5a4636',
                boxShadow: '0 2px 6px rgba(0,0,0,0.18), inset 0 1px 0 rgba(255,255,255,0.5)',
                touchAction: 'manipulation',
                ...(cloudSyncGlow
                  ? {
                      animation: 'cloudSyncPulse 1.2s ease-in-out infinite',
                      filter: 'drop-shadow(0 0 6px rgba(147, 130, 220, 0.8))',
                    }
                  : {}),
              }}
            >
              <span className="truncate min-w-0">{locationLabel}</span>
              <span aria-hidden="true" className="shrink-0 opacity-60">
                ·
              </span>
              <span className="shrink-0 whitespace-nowrap">
                {timeLabel} {skySymbol}
              </span>
              {foldWalletIntoChip && (
                <>
                  <span aria-hidden="true" className="shrink-0 opacity-60">
                    ·
                  </span>
                  <span className="shrink-0 inline-flex items-center gap-1">
                    <img
                      src="/TwilightGame/assets-optimized/ui/wallet.png"
                      alt="Gold"
                      className="w-4 h-4 object-contain"
                    />
                    <span>{gold}</span>
                  </span>
                </>
              )}
            </button>
          </div>

          {statusExpanded && (
            <div
              data-game-ui
              data-testid="hud-status-backdrop"
              className={`fixed inset-0 pointer-events-auto ${zClass(Z_HUD_MENU_SHEET)}`}
              onClick={() => setStatusExpanded(false)}
            >
              <div
                role="dialog"
                aria-label="Time and season"
                onClick={(event) => event.stopPropagation()}
                className="no-touch-callout absolute left-1/2 -translate-x-1/2 px-4 py-2.5 rounded-2xl border-2 border-[#8b7355] shadow-xl"
                style={{
                  top: `calc(${presenceIndicatorTopPx(true, touchTier)}px + env(safe-area-inset-top, 0px))`,
                  background: 'linear-gradient(135deg, #f8f3e6, #eadcc6)',
                  color: '#5a4636',
                }}
              >
                <div className="flex items-center justify-center gap-3">
                  <AnalogClock currentTime={currentTime} size={56} />
                  <SundialClock currentTime={currentTime} size={56} />
                </div>
                <p className="mt-1.5 text-center font-serif font-bold text-xs whitespace-nowrap">
                  {currentTime.season}, Day {currentTime.day} · Year {currentTime.year}
                </p>
              </div>
            </div>
          )}
        </>
      ) : (
        <div
          className={`absolute right-16 sm:right-20 ${zClass(Z_HUD)} pointer-events-none`}
          style={{
            top: `calc(${TOUCH_TOP_BAR_TOP_PX}px + env(safe-area-inset-top, 0px))`,
            ...(compact
              ? {
                  left: '50%',
                  right: 'auto',
                  transform: 'translateX(-50%)',
                  width: `${REGULAR_CLOCK_PANEL_WIDTH_PX}px`,
                  maxWidth: 'calc(100vw - 300px)',
                }
              : { right: 'calc(168px + env(safe-area-inset-right, 0px))' }),
          }}
        >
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
                {compact ? locationLabel : mapName}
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
          </div>
        </div>
      )}
    </>
  );
};

export default React.memo(HUD);
