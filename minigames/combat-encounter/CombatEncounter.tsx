/**
 * CombatEncounter — Cottagecore dialogue-style combat UI
 *
 * Renders like a conversation: NPC portrait on right, player on left,
 * narrative text in the middle, and three move buttons (Hearth/Wild/Shadow).
 */

import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import type { MiniGameComponentProps, MiniGameResult } from '../types';
import type { CombatMove } from './combatTypes';
import { COUNTERED_BY } from './combatTypes';
import { getCombatantByNPCName, getCombatantByGameId } from './antagonists';
import { cluesAtLevel, RULES_REMINDER, timeToChoose } from './combatClues';
import { useCombatLogic, calculateRewards } from './useCombatLogic';
import { gameState } from '../../GameState';
import { getPortraitSprite } from '../../utils/portraitSprites';
import { Direction } from '../../types';
import { DEFAULT_CHARACTER } from '../../utils/characterSprites';
import { STAMINA } from '../../constants';
import { Z_DIALOGUE, zClass } from '../../zIndex';
import { eventBus, GameEvent } from '../../utils/EventBus';
import { audioManager } from '../../utils/AudioManager';
import { trimField, MAX_BATTLE_LINE_CHARS } from '../../multiplayer/battle';
import { USABLE_ITEMS } from './usableItems';
import type { BattlePhase } from '../../multiplayer/battle';

// =============================================================================
// Move config (icons, colours, labels)
// =============================================================================

const MOVE_CONFIG: Record<CombatMove, { label: string; icon: string; colour: string }> = {
  strike: { label: 'Strike', icon: '\u2694\uFE0F', colour: '#c0392b' },
  block: { label: 'Block', icon: '\u{1F6E1}\uFE0F', colour: '#2980b9' },
  dodge: { label: 'Dodge', icon: '\u{1F4A8}', colour: '#27ae60' },
};

const SERIF_FONT = '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif';

// Keyframe animations injected once. Used for the pulsing aura around the
// enemy portrait and the floating wind-up icon that telegraphs intent.
const COMBAT_KEYFRAMES = `
@keyframes combatAuraPulse {
  0%, 100% { transform: scale(1); opacity: 0.85; }
  50% { transform: scale(1.04); opacity: 1; }
}
@keyframes combatIconWindup {
  0% { transform: translate(-50%, 0) scale(0.6) rotate(-4deg); opacity: 0; }
  20% { opacity: 1; }
  100% { transform: translate(-50%, -10px) scale(1.15) rotate(4deg); opacity: 1; }
}
@keyframes combatIconShake {
  0%, 100% { transform: translate(-50%, -10px) scale(1.15) rotate(4deg); }
  25% { transform: translate(-50%, -10px) scale(1.18) rotate(-4deg); }
  75% { transform: translate(-50%, -10px) scale(1.18) rotate(6deg); }
}
@keyframes combatCounterRing {
  0%, 100% { box-shadow: 0 0 0 2px var(--combat-ring-colour), 0 0 12px var(--combat-ring-colour); }
  50% { box-shadow: 0 0 0 3px var(--combat-ring-colour), 0 0 20px var(--combat-ring-colour); }
}
`;

// =============================================================================
// Sub-components
// =============================================================================

const StaminaBar: React.FC<{ current: number; max: number }> = ({ current, max }) => {
  const pct = Math.max(0, Math.min(100, (current / max) * 100));
  const barColour = pct > 50 ? '#4ade80' : pct > 25 ? '#facc15' : '#ef4444';

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ fontFamily: SERIF_FONT, fontSize: 13, color: '#d4c9a8' }}>Stamina</span>
      <div
        style={{
          flex: 1,
          height: 14,
          borderRadius: 7,
          background: 'rgba(0,0,0,0.4)',
          border: '1px solid rgba(255,255,255,0.15)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${pct}%`,
            height: '100%',
            borderRadius: 7,
            background: barColour,
            transition: 'width 0.4s ease, background 0.4s ease',
          }}
        />
      </div>
      <span
        style={{
          fontFamily: SERIF_FONT,
          fontSize: 13,
          color: '#d4c9a8',
          minWidth: 48,
          textAlign: 'right',
        }}
      >
        {Math.ceil(current)}/{max}
      </span>
    </div>
  );
};

const EnemyHits: React.FC<{ remaining: number; total: number }> = ({ remaining, total }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
    <span style={{ fontFamily: SERIF_FONT, fontSize: 13, color: '#d4c9a8' }}>Enemy</span>
    {Array.from({ length: total }, (_, i) => (
      <span
        key={i}
        style={{
          fontSize: 18,
          filter: i < remaining ? 'none' : 'grayscale(1) opacity(0.3)',
          transition: 'filter 0.3s ease',
        }}
      >
        {'\u2764\uFE0F'}
      </span>
    ))}
  </div>
);

const TimerBar: React.FC<{ progress: number; active: boolean }> = ({ progress, active }) => (
  <div
    style={{
      height: 6,
      borderRadius: 3,
      background: 'rgba(0,0,0,0.4)',
      overflow: 'hidden',
      opacity: active ? 1 : 0.3,
      transition: 'opacity 0.3s ease',
    }}
  >
    <div
      style={{
        width: `${progress * 100}%`,
        height: '100%',
        borderRadius: 3,
        background: progress > 0.5 ? '#4ade80' : progress > 0.25 ? '#facc15' : '#ef4444',
        transition: progress === 1 ? 'none' : 'width 0.05s linear',
      }}
    />
  </div>
);

// =============================================================================
// Item picker (simple inline list)
// =============================================================================

const ItemPicker: React.FC<{
  actions: MiniGameComponentProps['context']['actions'];
  onUse: (itemId: string) => void;
  onClose: () => void;
}> = ({ actions, onUse, onClose }) => {
  const available = USABLE_ITEMS.filter((item) => actions.hasItem(item.id));

  return (
    <div
      style={{
        position: 'absolute',
        bottom: '100%',
        left: 0,
        right: 0,
        marginBottom: 8,
        background: 'rgba(30, 25, 20, 0.95)',
        border: '2px solid rgba(200, 180, 140, 0.4)',
        borderRadius: 12,
        padding: 12,
        maxHeight: 200,
        overflowY: 'auto',
      }}
    >
      <div style={{ fontFamily: SERIF_FONT, fontSize: 14, color: '#d4c9a8', marginBottom: 8 }}>
        Use an item:
      </div>
      {available.length === 0 ? (
        <div style={{ fontFamily: SERIF_FONT, fontSize: 13, color: '#888', fontStyle: 'italic' }}>
          No usable items in your inventory
        </div>
      ) : (
        available.map((item) => (
          <button
            key={item.id}
            onClick={() => {
              onUse(item.id);
              onClose();
            }}
            style={{
              display: 'block',
              width: '100%',
              padding: '6px 10px',
              marginBottom: 4,
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(200,180,140,0.2)',
              borderRadius: 6,
              color: '#d4c9a8',
              fontFamily: SERIF_FONT,
              fontSize: 13,
              cursor: 'pointer',
              textAlign: 'left',
            }}
          >
            {item.label} (x{actions.getItemQuantity(item.id)})
          </button>
        ))
      )}
      <button
        onClick={onClose}
        style={{
          marginTop: 6,
          padding: '4px 12px',
          background: 'rgba(255,255,255,0.05)',
          border: '1px solid rgba(200,180,140,0.2)',
          borderRadius: 6,
          color: '#888',
          fontFamily: SERIF_FONT,
          fontSize: 12,
          cursor: 'pointer',
        }}
      >
        Cancel
      </button>
    </div>
  );
};

// =============================================================================
// Main Component
// =============================================================================

const CombatEncounter: React.FC<MiniGameComponentProps> = ({ context, onClose, onComplete }) => {
  const gameId = (context.triggerData.extra?.gameId as string) ?? '';
  const npcName = (context.triggerData.extra?.npcName as string) ?? '';
  const npcSprite = (context.triggerData.extra?.npcSprite as string) ?? '';
  const config = getCombatantByNPCName(npcName) ?? getCombatantByGameId(gameId);

  if (!config) {
    return (
      <div
        className={`fixed inset-0 ${zClass(Z_DIALOGUE)}`}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'rgba(0,0,0,0.8)',
          color: '#d4c9a8',
          fontFamily: SERIF_FONT,
        }}
      >
        <div>
          <p>Unknown combatant: {npcName || gameId || '(none)'}</p>
          <button
            onClick={onClose}
            style={{ marginTop: 12, padding: '8px 16px', cursor: 'pointer' }}
          >
            Leave
          </button>
        </div>
      </div>
    );
  }

  // Use config name/sprite when not available from triggerData (e.g. DevTools launch)
  const displayName = npcName || config.npcName;
  const displaySprite = npcSprite || config.portraitSprite;

  return (
    <CombatEncounterInner
      config={config}
      npcName={displayName}
      npcSprite={displaySprite}
      context={context}
      onClose={onClose}
      onComplete={onComplete}
    />
  );
};

/** Inner component — only rendered when config is valid, so hooks are safe */
const CombatEncounterInner: React.FC<
  MiniGameComponentProps & {
    config: NonNullable<ReturnType<typeof getCombatantByNPCName>>;
    npcName: string;
    npcSprite: string;
  }
> = ({ config, npcName, npcSprite, context, onComplete }) => {
  // Read once: the level cannot change during a fight. Leaving the mines or the
  // forest puts its depth back to 0, so only the place you are in counts.
  const [clues] = useState(() =>
    cluesAtLevel(Math.max(gameState.getCaveDepth(), gameState.getForestDepth()))
  );
  const combat = useCombatLogic(
    config,
    context.actions,
    timeToChoose(clues, config.telegraphDurationMs)
  );
  const { state } = combat;

  const playerSprite = useMemo(
    () =>
      getPortraitSprite(
        gameState.getSelectedCharacter() || DEFAULT_CHARACTER,
        Direction.Down,
        gameState.isFairyForm()
      ),
    []
  );

  const currentEnemySprite = useMemo(() => {
    if (state.phase === 'telegraph' && state.telegraphedMove && clues.moveColour) {
      return config.actionSprites?.[state.telegraphedMove] ?? npcSprite;
    }
    if ((state.phase === 'reveal' || state.phase === 'result') && state.actualMove) {
      return config.actionSprites?.[state.actualMove] ?? npcSprite;
    }
    return npcSprite;
  }, [state.phase, state.telegraphedMove, state.actualMove, clues, config, npcSprite]);

  const [showItemPicker, setShowItemPicker] = useState(false);
  const [stamina, setStamina] = useState(context.actions.getStamina());
  const [, setIntroReady] = useState(false);
  const [fadeToBlack, setFadeToBlack] = useState(false);

  /** The most recent cheer from a spectator, shown for a few seconds. */
  const [cheer, setCheer] = useState<{ name: string; stamina: number } | null>(null);

  const npcId = context.triggerData.npcId ?? '';

  /**
   * The phase the fight ended on, read by the unmount cleanup below.
   *
   * A win must leave its record standing — it is how the other players in the
   * cave learn the goblin fell and where the passage opened — while a loss or a
   * flight should take it straight off the board so nobody keeps watching a
   * fight that is over.
   */
  const finalPhaseRef = useRef<BattlePhase>('fight');

  // Show intro text on mount, wait for player to click Ready
  useEffect(() => {
    combat.showIntro();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * Some antagonists (currently just the goblin) have their own battle theme.
   * Crossfades away whatever was playing — usually the cave's ambient music —
   * for the whole fight, then crossfades back to it (or to silence) on the way
   * out, whichever way the fight ends. Mirrors CutscenePlayer's capture/restore.
   */
  const previousMusicRef = useRef<string | null>(null);
  useEffect(() => {
    if (!config.battleMusic) return;

    previousMusicRef.current = audioManager.getCurrentMusic();
    audioManager.playMusic(config.battleMusic, { fadeIn: 600, crossfade: true });

    return () => {
      audioManager.stopMusic(800);
      if (previousMusicRef.current) {
        audioManager.playMusic(previousMusicRef.current, { fadeIn: 800, crossfade: true });
      }
    };
  }, [config.battleMusic]);

  const handleReady = useCallback(() => {
    setIntroReady(true);
    combat.start();
  }, [combat]);

  // Track stamina via EventBus — drainStamina (and item-use restoration) emits
  // STAMINA_CHANGED, so we re-read on every event rather than polling every 100ms.
  useEffect(() => {
    setStamina(context.actions.getStamina());
    return eventBus.on(GameEvent.STAMINA_CHANGED, (payload) => {
      setStamina(payload.value);
    });
  }, [context.actions]);

  /**
   * Publish the fight so nearby players can watch and cheer.
   *
   * An EventBus emit rather than a Firebase call: the mini-game must keep
   * working in a build with no Firebase at all, and `useBattleController` is
   * where the transport (and the "is this a shared map" question) lives.
   *
   * Every phase is published, not only the round boundaries — a spectator
   * watching a health bar that only moves once every four seconds cannot tell
   * a hard-fought round from a frozen screen.
   */
  useEffect(() => {
    if (!npcId) return;

    const phase: BattlePhase =
      state.phase === 'victory'
        ? 'won'
        : state.phase === 'defeat'
          ? 'lost'
          : state.phase === 'fled'
            ? 'fled'
            : 'fight';
    finalPhaseRef.current = phase;

    // The terminal record is App.tsx's to publish: a win has to carry the tile
    // where the passage opened, and that is not known until the reward handler
    // has picked one. Publishing "won" from here too would put two victory
    // records on the wire, one of them without the tile.
    if (phase !== 'fight') return;

    eventBus.emit(GameEvent.BATTLE_PROGRESSED, {
      npcId,
      enemyName: npcName,
      phase,
      round: state.round,
      hitsRemaining: state.enemyHitsRemaining,
      hitsTotal: config.hitsToDefeat,
      stamina: Math.round(stamina),
      line: trimField(state.narrativeText, MAX_BATTLE_LINE_CHARS),
    });
  }, [
    npcId,
    npcName,
    config.hitsToDefeat,
    state.phase,
    state.round,
    state.enemyHitsRemaining,
    state.narrativeText,
    stamina,
  ]);

  // Take the fight off the board when the screen closes, however it closes.
  useEffect(() => {
    return () => {
      if (npcId) {
        eventBus.emit(GameEvent.BATTLE_ENDED, { npcId, outcome: finalPhaseRef.current });
      }
    };
  }, [npcId]);

  /**
   * Somebody cheered. The stamina is already applied by the controller — this
   * is only the part the fighter sees, which is the point of cheering.
   */
  useEffect(() => {
    return eventBus.on(GameEvent.BATTLE_CHEERED, (payload) => {
      if (payload.npcId !== npcId) return;
      setCheer({ name: payload.name, stamina: payload.stamina });
    });
  }, [npcId]);

  useEffect(() => {
    if (!cheer) return;
    const timer = setTimeout(() => setCheer(null), 3000);
    return () => clearTimeout(timer);
  }, [cheer]);

  // Handle combat end
  useEffect(() => {
    if (state.phase === 'victory') {
      const rewards = calculateRewards(config);
      const timer = setTimeout(() => {
        const result: MiniGameResult = {
          success: true,
          score: state.round,
          goldReward: rewards.gold,
          rewards: rewards.items,
          message: `Victory! Gained ${rewards.gold} gold${rewards.items.length > 0 ? ' and items' : ''}.`,
          messageType: 'success',
          progressData: {
            lastWin: Date.now(),
            totalWins: (context.storage.load<Record<string, number>>()?.totalWins ?? 0) + 1,
          },
        };
        onComplete(result);
      }, 2500);
      return () => clearTimeout(timer);
    }

    if (state.phase === 'defeat') {
      // Show defeat text briefly, then fade to black, then transition
      const fadeTimer = setTimeout(() => {
        setFadeToBlack(true);
      }, 1500);
      const transitionTimer = setTimeout(() => {
        // Trigger exhaustion (teleport to Mum's kitchen, restore stamina)
        context.actions.triggerExhaustion();
        onComplete({
          success: false,
          progressData: {
            lastDefeat: Date.now(),
            totalDefeats: (context.storage.load<Record<string, number>>()?.totalDefeats ?? 0) + 1,
          },
        });
      }, 3500); // 1.5s text + 2s fade
      return () => {
        clearTimeout(fadeTimer);
        clearTimeout(transitionTimer);
      };
    }

    if (state.phase === 'fled') {
      const timer = setTimeout(() => {
        onComplete({
          success: false,
          message: 'You escaped safely.',
          messageType: 'info',
        });
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [state.phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleUseItem = useCallback(
    (itemId: string) => {
      combat.useItem(itemId);
      // No setStamina call needed — STAMINA_CHANGED listener picks it up.
    },
    [combat]
  );

  const isIntro = state.phase === 'intro';
  const isActionPhase = state.phase === 'telegraph';
  const isCombatActive = !['victory', 'defeat', 'fled', 'intro'].includes(state.phase);

  // Determine outcome indicator
  // Visual telegraph: during the telegraph phase we colour-code intent via the
  // enemy portrait aura, a floating wind-up icon, and a highlight on the
  // player's countering button. The feint is preserved \u2014 the highlighted
  // counter may be the "wrong" one if the enemy is faking.
  const showTelegraphCue = state.phase === 'telegraph' && state.telegraphedMove !== null;
  const telegraphedMove = showTelegraphCue ? state.telegraphedMove! : null;
  const telegraphColour =
    telegraphedMove && clues.moveColour ? MOVE_CONFIG[telegraphedMove].colour : null;
  const telegraphIcon =
    telegraphedMove && clues.moveSymbol ? MOVE_CONFIG[telegraphedMove].icon : null;
  const counterMove: CombatMove | null =
    telegraphedMove && clues.counterButton ? COUNTERED_BY[telegraphedMove] : null;

  const outcomeIcon =
    state.roundOutcome === 'win'
      ? '\u2728'
      : state.roundOutcome === 'lose'
        ? '\u{1F4A5}'
        : state.roundOutcome === 'draw'
          ? '\u{1F300}'
          : null;

  return (
    <div
      className={`fixed inset-0 ${zClass(Z_DIALOGUE)} overflow-hidden`}
      style={{ pointerEvents: 'auto' }}
    >
      <style>{COMBAT_KEYFRAMES}</style>
      {/* Background — captures clicks so nothing reaches the game beneath */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(30, 30, 50, 0.85) 0%, rgba(20, 20, 35, 0.95) 100%)',
        }}
      />

      {/* Fade to black overlay (defeat) */}
      <div
        className="absolute inset-0"
        style={{
          background: 'black',
          opacity: fadeToBlack ? 1 : 0,
          transition: 'opacity 2s ease-in',
          zIndex: 10,
          pointerEvents: 'none',
        }}
      />

      {/* Character portraits */}
      <div className="absolute inset-0 flex items-end justify-between pointer-events-none">
        {/* Player (left) */}
        <div
          className="relative flex-shrink-0"
          style={{ width: '35%', height: '80%', marginBottom: '10%' }}
        >
          <img
            src={playerSprite}
            alt="You"
            className="absolute bottom-0 left-0 w-full h-full object-contain object-bottom"
            style={{
              imageRendering: 'auto',
              filter: 'drop-shadow(0 0 30px rgba(100, 200, 255, 0.3))',
              transform: 'scaleX(-1)',
              opacity: state.phase === 'defeat' ? 0.4 : 1,
              transition: 'opacity 0.5s ease',
            }}
          />
        </div>

        {/* Enemy (right) */}
        <div
          className="relative flex-shrink-0"
          style={{ width: '35%', height: '80%', marginBottom: '10%' }}
        >
          {currentEnemySprite && (
            <img
              src={currentEnemySprite}
              alt={npcName}
              className="absolute bottom-0 right-0 w-full h-full object-contain object-bottom"
              style={{
                imageRendering: 'auto',
                // Swap the dull red drop-shadow for a brighter move-coloured
                // aura during the telegraph phase. Pulses via keyframes so
                // it's obvious the enemy is committing to something.
                filter: telegraphColour
                  ? `drop-shadow(0 0 24px ${telegraphColour}cc) drop-shadow(0 0 60px ${telegraphColour}88)`
                  : 'drop-shadow(0 0 30px rgba(255, 80, 80, 0.3))',
                opacity: state.phase === 'victory' ? 0.4 : 1,
                transformOrigin: 'bottom center',
                transition: 'opacity 0.5s ease, filter 0.25s ease',
                animation: telegraphColour
                  ? 'combatAuraPulse 0.8s ease-in-out infinite'
                  : undefined,
              }}
            />
          )}
          {/* Floating wind-up icon: shows the move the enemy is telegraphing
              as a large symbol above their portrait. Grows + shakes as the
              timer runs out for unmistakable visual intent. */}
          {telegraphIcon && telegraphColour && (
            <div
              aria-hidden
              style={{
                position: 'absolute',
                top: '8%',
                left: '50%',
                fontSize: 84,
                pointerEvents: 'none',
                textShadow: `0 0 18px ${telegraphColour}, 0 0 36px ${telegraphColour}aa`,
                filter: `drop-shadow(0 4px 8px rgba(0,0,0,0.6))`,
                animation:
                  state.timerProgress < 0.35
                    ? 'combatIconWindup 0.4s ease-out forwards, combatIconShake 0.18s ease-in-out infinite 0.4s'
                    : 'combatIconWindup 0.4s ease-out forwards',
              }}
            >
              {telegraphIcon}
            </div>
          )}
        </div>
      </div>

      {/* Combat UI panel */}
      <div
        className="absolute left-1/2 bottom-0"
        style={{
          transform: 'translateX(-50%)',
          width: 'min(600px, 92vw)',
          padding: '16px 20px 24px',
        }}
      >
        {/* Name plate */}
        <div
          style={{
            fontFamily: SERIF_FONT,
            fontSize: 16,
            fontWeight: 600,
            color: '#f0e6cc',
            marginBottom: 8,
            textShadow: '0 1px 3px rgba(0,0,0,0.5)',
          }}
        >
          {npcName}
          {state.round > 0 && (
            <span style={{ fontSize: 12, color: '#888', marginLeft: 8 }}>Round {state.round}</span>
          )}
        </div>

        {/* Narrative text box */}
        <div
          style={{
            background: 'rgba(30, 25, 20, 0.9)',
            border: '2px solid rgba(200, 180, 140, 0.3)',
            borderRadius: 12,
            padding: '14px 18px',
            minHeight: 60,
            marginBottom: 10,
            position: 'relative',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {/* Telegraph move symbol — shows during telegraph; fades/crosses out on feint reveal */}
            {state.telegraphedMove &&
              (clues.moveSymbol
                ? ['telegraph', 'reveal', 'result']
                : ['reveal', 'result']
              ).includes(state.phase) && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                  <span
                    style={{
                      fontSize: 32,
                      opacity: state.phase === 'telegraph' ? 1 : state.isFeint ? 0.25 : 0.5,
                      transition: 'opacity 0.3s ease',
                      filter:
                        state.phase === 'telegraph'
                          ? `drop-shadow(0 0 8px ${MOVE_CONFIG[state.telegraphedMove].colour}66)`
                          : 'none',
                      textDecoration:
                        state.isFeint && state.phase !== 'telegraph' ? 'line-through' : 'none',
                    }}
                    title={`Telegraphing: ${MOVE_CONFIG[state.telegraphedMove].label}`}
                  >
                    {MOVE_CONFIG[state.telegraphedMove].icon}
                  </span>
                  {/* Show actual move icon after feint is revealed */}
                  {state.isFeint && state.actualMove && state.phase !== 'telegraph' && (
                    <>
                      <span style={{ fontSize: 16, color: '#d4a0a0' }}>{'\u2192'}</span>
                      <span
                        style={{
                          fontSize: 32,
                          filter: `drop-shadow(0 0 8px ${MOVE_CONFIG[state.actualMove].colour}88)`,
                        }}
                      >
                        {MOVE_CONFIG[state.actualMove].icon}
                      </span>
                    </>
                  )}
                </div>
              )}
            <p
              style={{
                fontFamily: SERIF_FONT,
                fontSize: 15,
                lineHeight: 1.5,
                color: '#d4c9a8',
                margin: 0,
                flex: 1,
              }}
            >
              {state.narrativeText}
            </p>
          </div>
          {/* Somebody in the cave is cheering. Sits with the narrative rather
              than in a corner: it is part of what is happening to you. */}
          {cheer && (
            <p
              style={{
                fontFamily: SERIF_FONT,
                fontSize: 14,
                color: '#facc15',
                margin: '8px 0 0',
                textAlign: 'center',
                animation: 'bounce 0.5s ease',
              }}
            >
              {cheer.name} is cheering you on!
              {cheer.stamina > 0 ? ` (+${cheer.stamina} stamina)` : ''}
            </p>
          )}
          {outcomeIcon && state.phase === 'result' && (
            <span
              style={{
                position: 'absolute',
                top: -10,
                right: 12,
                fontSize: 24,
                animation: 'bounce 0.5s ease',
              }}
            >
              {outcomeIcon}
            </span>
          )}
        </div>

        {/* Timer bar (hidden during intro) */}
        {!isIntro && (
          <TimerBar progress={state.timerProgress} active={state.phase === 'telegraph'} />
        )}

        {/* Intro: Ready button */}
        {isIntro && (
          <div style={{ marginTop: 16, textAlign: 'center' }}>
            <button
              onClick={handleReady}
              style={{
                padding: '14px 40px',
                borderRadius: 10,
                border: '2px solid rgba(200, 180, 140, 0.4)',
                background: 'rgba(255,255,255,0.1)',
                color: '#f0e6cc',
                fontFamily: SERIF_FONT,
                fontSize: 17,
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                letterSpacing: 1,
              }}
            >
              Stand your ground
            </button>
            {!clues.counterButton && (
              <p
                style={{
                  fontFamily: SERIF_FONT,
                  fontSize: 13,
                  color: '#d4c9a8',
                  margin: '10px 0 0',
                }}
              >
                {RULES_REMINDER}
              </p>
            )}
            <div style={{ marginTop: 10 }}>
              <button
                onClick={() => combat.flee()}
                style={{
                  padding: '8px 20px',
                  borderRadius: 8,
                  border: '1px solid rgba(200, 100, 100, 0.3)',
                  background: 'rgba(255,80,80,0.08)',
                  color: '#d4a0a0',
                  fontFamily: SERIF_FONT,
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                {'\u{1F3C3}'} Flee ({config.fleeCost} stamina)
              </button>
            </div>
          </div>
        )}

        {/* Move buttons (hidden during intro) */}
        {!isIntro && (
          <div
            style={{
              display: 'flex',
              gap: 10,
              marginTop: 10,
              justifyContent: 'center',
            }}
          >
            {(['strike', 'block', 'dodge'] as CombatMove[]).map((move) => {
              const cfg = MOVE_CONFIG[move];
              const isPlayerMove = state.playerMove === move;
              const isEnemyMove =
                state.actualMove === move && ['reveal', 'result'].includes(state.phase);
              // Highlight the move that would beat the telegraphed move, so
              // the player has a clear visual answer to "what should I press?"
              // — but they still have to decide whether the telegraph is true
              // or a feint.
              const isCounterHint = counterMove === move && !isPlayerMove;
              const ringStyle: React.CSSProperties = isCounterHint
                ? {
                    // CSS variable consumed by the combatCounterRing keyframe
                    ['--combat-ring-colour' as never]: `${cfg.colour}cc`,
                    animation: 'combatCounterRing 1.1s ease-in-out infinite',
                  }
                : {};

              return (
                <button
                  key={move}
                  onClick={() => combat.chooseMove(move)}
                  disabled={!isActionPhase}
                  style={{
                    flex: 1,
                    padding: '14px 8px',
                    borderRadius: 10,
                    border: isPlayerMove
                      ? `2px solid ${cfg.colour}`
                      : '2px solid rgba(200, 180, 140, 0.2)',
                    background: isPlayerMove
                      ? `${cfg.colour}33`
                      : isCounterHint
                        ? `${cfg.colour}1f`
                        : isActionPhase
                          ? 'rgba(255,255,255,0.08)'
                          : 'rgba(255,255,255,0.03)',
                    color: isActionPhase ? '#f0e6cc' : '#666',
                    fontFamily: SERIF_FONT,
                    fontSize: 15,
                    fontWeight: 600,
                    cursor: isActionPhase ? 'pointer' : 'default',
                    transition: 'background 0.2s ease, border 0.2s ease, opacity 0.2s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 4,
                    position: 'relative',
                    opacity: isActionPhase ? 1 : 0.5,
                    ...ringStyle,
                  }}
                >
                  <span style={{ fontSize: 24 }}>{cfg.icon}</span>
                  <span>{cfg.label}</span>
                  {isEnemyMove && (
                    <span
                      style={{
                        position: 'absolute',
                        top: -6,
                        right: -6,
                        fontSize: 14,
                        background: 'rgba(255,60,60,0.9)',
                        borderRadius: '50%',
                        width: 22,
                        height: 22,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {'\u2694\uFE0F'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Status row: stamina + enemy hits */}
        <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <StaminaBar current={stamina} max={STAMINA.MAX} />
          <EnemyHits remaining={state.enemyHitsRemaining} total={config.hitsToDefeat} />
        </div>

        {/* Action row: use item + flee */}
        {isCombatActive && (
          <div
            style={{
              display: 'flex',
              gap: 10,
              marginTop: 10,
              justifyContent: 'space-between',
              position: 'relative',
            }}
          >
            {showItemPicker && (
              <ItemPicker
                actions={context.actions}
                onUse={handleUseItem}
                onClose={() => setShowItemPicker(false)}
              />
            )}
            <button
              onClick={() => setShowItemPicker(!showItemPicker)}
              style={{
                padding: '8px 16px',
                borderRadius: 8,
                border: '1px solid rgba(200, 180, 140, 0.2)',
                background: 'rgba(255,255,255,0.06)',
                color: '#d4c9a8',
                fontFamily: SERIF_FONT,
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              {'\u{1F392}'} Use Item
            </button>
            <button
              onClick={() => combat.flee()}
              style={{
                padding: '8px 16px',
                borderRadius: 8,
                border: '1px solid rgba(200, 100, 100, 0.3)',
                background: 'rgba(255,80,80,0.08)',
                color: '#d4a0a0',
                fontFamily: SERIF_FONT,
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              {'\u{1F3C3}'} Flee
            </button>
          </div>
        )}

        {/* End-state close button */}
        {['victory', 'defeat', 'fled'].includes(state.phase) && (
          <div style={{ marginTop: 12, textAlign: 'center' }}>
            <span
              style={{
                fontFamily: SERIF_FONT,
                fontSize: 13,
                color: '#888',
                fontStyle: 'italic',
              }}
            >
              {state.phase === 'victory'
                ? 'Collecting your spoils...'
                : state.phase === 'defeat'
                  ? 'Fading to black...'
                  : 'Making your escape...'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export default CombatEncounter;
