import React, { useState, useEffect } from 'react';
import { TimeManager, Season } from '../utils/TimeManager';
import { type WeatherType } from '../data/weatherConfig';
import { isDebugLogEnabled, setDebugLogsEnabled } from '../utils/debugLog';
import { gameState } from '../GameState';
import { characterData } from '../utils/CharacterData';
import { farmManager } from '../utils/farmManager';
import { mapManager } from '../maps/MapManager';
import { FarmPlotState } from '../types';
import { audioManager, type SoundCategory, type AudioEffects } from '../utils/AudioManager';
import { magicManager } from '../utils/MagicManager';
import { inventoryManager } from '../utils/inventoryManager';
import { decorationManager } from '../utils/DecorationManager';
import { getLocalPaintingCount, LOCAL_PAINTING_LIMIT } from '../utils/paintingImageService';
import { handleF9 } from '../utils/keyHandlers/debugKeys';
import { globalEventManager } from '../utils/GlobalEventManager';
import { eventChainManager } from '../utils/EventChainManager';
import {
  EXAMPLE_GLOBAL_EVENTS,
  getRandomExampleEvent,
  getRandomExampleEventByType,
  type ExampleGlobalEvent,
} from '../data/exampleGlobalEvents';
import type { SharedEventType } from '../firebase/types';
import { isFirebaseLoaded } from '../firebase/safe';
import { getAllMiniGames } from '../minigames/registry';
import { miniGameManager } from '../minigames/MiniGameManager';
import type { MiniGameTriggerData } from '../minigames/types';
import { cutsceneManager } from '../utils/CutsceneManager';
import { ALL_CUTSCENES } from '../data/cutscenes';
import { debugLog } from '../utils/debugLog';
import { lazyDevPanel } from './lazyDevPanel';
import './DevTools.css';

const DevToolsDatabase = lazyDevPanel(() => import('./DevToolsDatabase'));

interface DevToolsProps {
  onClose: () => void;
  onFarmUpdate?: () => void;
  onFairyFormToggle?: (active: boolean) => void;
  isFairyForm?: boolean;
  onOpenMiniGame?: (miniGameId: string, triggerData: MiniGameTriggerData) => void;
}

/**
 * Audio Debug Section - volume controls and audio testing
 */
const AudioDebugSection: React.FC = () => {
  const [audioStats, setAudioStats] = useState({
    loaded: 0,
    loading: 0,
    active: 0,
    musicPlaying: false,
  });
  const [volumes, setVolumes] = useState({
    master: audioManager.getVolume('master'),
    music: audioManager.getVolume('music'),
    ambient: audioManager.getVolume('ambient'),
    sfx: audioManager.getVolume('sfx'),
    ui: audioManager.getVolume('ui'),
  });
  const [muted, setMuted] = useState(audioManager.isMuted());

  // Update stats periodically
  useEffect(() => {
    const updateStats = () => {
      setAudioStats(audioManager.getStats());
      setMuted(audioManager.isMuted());
    };
    updateStats();
    const interval = setInterval(updateStats, 500);
    return () => clearInterval(interval);
  }, []);

  const handleVolumeChange = (category: SoundCategory, value: number) => {
    audioManager.setVolume(category, value);
    setVolumes((prev) => ({ ...prev, [category]: value }));
  };

  const handleMuteToggle = () => {
    const newMuted = audioManager.toggleMute();
    setMuted(newMuted);
  };

  const testSound = (key: string) => {
    if (audioManager.hasSound(key)) {
      audioManager.playSfx(key);
    } else {
      debugLog('DevTools', `Sound "${key}" not loaded yet`);
    }
  };

  return (
    <>
      <div className="devtools-status" style={{ marginBottom: '12px' }}>
        <p>
          <strong>Sounds Loaded:</strong> {audioStats.loaded} | <strong>Active:</strong>{' '}
          {audioStats.active}
        </p>
        <p>
          <strong>Music:</strong> {audioStats.musicPlaying ? 'Playing' : 'Stopped'}
        </p>
      </div>

      <div className="devtools-control">
        <label>
          <input type="checkbox" checked={muted} onChange={handleMuteToggle} /> Mute All Audio
        </label>
      </div>

      <div className="devtools-control">
        <label>Master Volume ({Math.round(volumes.master * 100)}%)</label>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={volumes.master}
          onChange={(e) => handleVolumeChange('master', parseFloat(e.target.value))}
          disabled={muted}
        />
      </div>

      <div className="devtools-control">
        <label>Music ({Math.round(volumes.music * 100)}%)</label>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={volumes.music}
          onChange={(e) => handleVolumeChange('music', parseFloat(e.target.value))}
          disabled={muted}
        />
      </div>

      <div className="devtools-control">
        <label>Ambient ({Math.round(volumes.ambient * 100)}%)</label>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={volumes.ambient}
          onChange={(e) => handleVolumeChange('ambient', parseFloat(e.target.value))}
          disabled={muted}
        />
      </div>

      <div className="devtools-control">
        <label>Sound Effects ({Math.round(volumes.sfx * 100)}%)</label>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={volumes.sfx}
          onChange={(e) => handleVolumeChange('sfx', parseFloat(e.target.value))}
          disabled={muted}
        />
      </div>

      <div className="devtools-control">
        <label>UI Sounds ({Math.round(volumes.ui * 100)}%)</label>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={volumes.ui}
          onChange={(e) => handleVolumeChange('ui', parseFloat(e.target.value))}
          disabled={muted}
        />
      </div>

      <div className="devtools-control" style={{ marginTop: '12px' }}>
        <label>Test Sounds</label>
        <div style={{ display: 'flex', gap: '8px', marginTop: '4px', flexWrap: 'wrap' }}>
          <button
            className="devtools-button"
            onClick={() => testSound('sfx_till')}
            title="Test till sound"
          >
            Till
          </button>
          <button
            className="devtools-button"
            onClick={() => testSound('sfx_hoe')}
            title="Test hoe sound"
          >
            Hoe
          </button>
          <button
            className="devtools-button"
            onClick={() => testSound('sfx_door_open')}
            title="Test door sound"
          >
            Door
          </button>
          <button
            className="devtools-button"
            onClick={() => testSound('sfx_magic_transition')}
            title="Test magic sound"
          >
            Magic
          </button>
        </div>
        <small style={{ display: 'block', marginTop: '4px', opacity: 0.7 }}>
          Add audio files to /public/assets/audio/ to enable sounds
        </small>
      </div>
    </>
  );
};

/**
 * Audio Effects Section - filters, reverb, and presets
 */
const AudioEffectsSection: React.FC = () => {
  const [effects, setEffects] = useState<AudioEffects>(audioManager.getEffects());
  const [codeSnippet, setCodeSnippet] = useState('');

  // Update local state from audioManager
  const syncEffects = () => {
    setEffects(audioManager.getEffects());
    setCodeSnippet(audioManager.getEffectCodeSnippet());
  };

  // Low-pass filter controls
  const handleLowPassToggle = () => {
    audioManager.setLowPassFilter(!effects.lowPassEnabled);
    syncEffects();
  };

  const handleLowPassFreq = (value: number) => {
    audioManager.setLowPassFilter(effects.lowPassEnabled, value);
    syncEffects();
  };

  const handleLowPassQ = (value: number) => {
    audioManager.setLowPassFilter(effects.lowPassEnabled, undefined, value);
    syncEffects();
  };

  // High-pass filter controls
  const handleHighPassToggle = () => {
    audioManager.setHighPassFilter(!effects.highPassEnabled);
    syncEffects();
  };

  const handleHighPassFreq = (value: number) => {
    audioManager.setHighPassFilter(effects.highPassEnabled, value);
    syncEffects();
  };

  // Reverb controls
  const handleReverbToggle = () => {
    audioManager.setReverb(!effects.reverbEnabled);
    syncEffects();
  };

  const handleReverbMix = (value: number) => {
    audioManager.setReverb(effects.reverbEnabled, value);
    syncEffects();
  };

  const handleReverbDelay = (value: number) => {
    audioManager.setReverb(effects.reverbEnabled, undefined, value);
    syncEffects();
  };

  const handleReverbDecay = (value: number) => {
    audioManager.setReverb(effects.reverbEnabled, undefined, undefined, value);
    syncEffects();
  };

  // Presets
  const handlePreset = (
    preset: 'none' | 'underwater' | 'cave' | 'indoor' | 'distant' | 'dream'
  ) => {
    audioManager.applyEffectPreset(preset);
    syncEffects();
  };

  // Copy code snippet
  const copyCodeSnippet = () => {
    navigator.clipboard.writeText(codeSnippet);
  };

  return (
    <>
      {/* Presets */}
      <div className="devtools-control">
        <label>Effect Presets</label>
        <div style={{ display: 'flex', gap: '4px', marginTop: '4px', flexWrap: 'wrap' }}>
          <button className="devtools-button" onClick={() => handlePreset('none')}>
            None
          </button>
          <button className="devtools-button" onClick={() => handlePreset('underwater')}>
            Underwater
          </button>
          <button className="devtools-button" onClick={() => handlePreset('cave')}>
            Cave
          </button>
          <button className="devtools-button" onClick={() => handlePreset('indoor')}>
            Indoor
          </button>
          <button className="devtools-button" onClick={() => handlePreset('distant')}>
            Distant
          </button>
          <button className="devtools-button" onClick={() => handlePreset('dream')}>
            Dream
          </button>
        </div>
      </div>

      {/* Low-pass Filter */}
      <div className="devtools-control" style={{ marginTop: '12px' }}>
        <label>
          <input type="checkbox" checked={effects.lowPassEnabled} onChange={handleLowPassToggle} />{' '}
          Low-Pass Filter (Muffle)
        </label>
      </div>
      {effects.lowPassEnabled && (
        <>
          <div className="devtools-control">
            <label>Frequency: {effects.lowPassFrequency} Hz</label>
            <input
              type="range"
              min="100"
              max="10000"
              step="100"
              value={effects.lowPassFrequency}
              onChange={(e) => handleLowPassFreq(parseFloat(e.target.value))}
            />
          </div>
          <div className="devtools-control">
            <label>Resonance (Q): {effects.lowPassQ.toFixed(1)}</label>
            <input
              type="range"
              min="0.1"
              max="10"
              step="0.1"
              value={effects.lowPassQ}
              onChange={(e) => handleLowPassQ(parseFloat(e.target.value))}
            />
          </div>
        </>
      )}

      {/* High-pass Filter */}
      <div className="devtools-control" style={{ marginTop: '8px' }}>
        <label>
          <input
            type="checkbox"
            checked={effects.highPassEnabled}
            onChange={handleHighPassToggle}
          />{' '}
          High-Pass Filter (Tinny)
        </label>
      </div>
      {effects.highPassEnabled && (
        <div className="devtools-control">
          <label>Frequency: {effects.highPassFrequency} Hz</label>
          <input
            type="range"
            min="20"
            max="2000"
            step="10"
            value={effects.highPassFrequency}
            onChange={(e) => handleHighPassFreq(parseFloat(e.target.value))}
          />
        </div>
      )}

      {/* Reverb */}
      <div className="devtools-control" style={{ marginTop: '8px' }}>
        <label>
          <input type="checkbox" checked={effects.reverbEnabled} onChange={handleReverbToggle} />{' '}
          Reverb (Echo)
        </label>
      </div>
      {effects.reverbEnabled && (
        <>
          <div className="devtools-control">
            <label>Mix: {Math.round(effects.reverbMix * 100)}%</label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={effects.reverbMix}
              onChange={(e) => handleReverbMix(parseFloat(e.target.value))}
            />
          </div>
          <div className="devtools-control">
            <label>Delay: {effects.reverbDelay.toFixed(2)}s</label>
            <input
              type="range"
              min="0.01"
              max="0.8"
              step="0.01"
              value={effects.reverbDelay}
              onChange={(e) => handleReverbDelay(parseFloat(e.target.value))}
            />
          </div>
          <div className="devtools-control">
            <label>Decay: {Math.round(effects.reverbDecay * 100)}%</label>
            <input
              type="range"
              min="0"
              max="0.9"
              step="0.05"
              value={effects.reverbDecay}
              onChange={(e) => handleReverbDecay(parseFloat(e.target.value))}
            />
          </div>
        </>
      )}

      {/* Code Snippet */}
      <div className="devtools-control" style={{ marginTop: '12px' }}>
        <label>Copy to Code</label>
        <pre
          style={{
            background: '#1a1a2e',
            padding: '8px',
            borderRadius: '4px',
            fontSize: '11px',
            overflow: 'auto',
            maxHeight: '80px',
            marginTop: '4px',
          }}
        >
          {codeSnippet || '// No effects active'}
        </pre>
        <button
          className="devtools-button"
          onClick={copyCodeSnippet}
          style={{ marginTop: '4px' }}
          title="Copy code to clipboard"
        >
          Copy Code
        </button>
      </div>
    </>
  );
};

/**
 * Magic Debug Section - controls for magic system testing
 */
const MagicDebugSection: React.FC = () => {
  const [magicBookUnlocked, setMagicBookUnlocked] = useState(magicManager.isMagicBookUnlocked());
  const [currentLevel, setCurrentLevel] = useState(magicManager.getCurrentLevel());

  // Update state periodically
  useEffect(() => {
    const updateStats = () => {
      setMagicBookUnlocked(magicManager.isMagicBookUnlocked());
      setCurrentLevel(magicManager.getCurrentLevel());
    };
    updateStats();
    const interval = setInterval(updateStats, 500);
    return () => clearInterval(interval);
  }, []);

  const handleUnlockMagicBook = () => {
    magicManager.unlockMagicBook();
    setMagicBookUnlocked(true);
    setCurrentLevel(magicManager.getCurrentLevel());
    debugLog('DevTools', 'Magic book unlocked!');
  };

  return (
    <>
      <div className="devtools-status" style={{ marginBottom: '12px' }}>
        <p>
          <strong>Magic Book:</strong> {magicBookUnlocked ? '✨ Unlocked' : '🔒 Locked'}
        </p>
        {magicBookUnlocked && (
          <p>
            <strong>Level:</strong> {currentLevel.charAt(0).toUpperCase() + currentLevel.slice(1)}
          </p>
        )}
      </div>

      {!magicBookUnlocked && (
        <div className="devtools-control">
          <button
            className="devtools-button"
            onClick={handleUnlockMagicBook}
            title="Unlock the magic book and novice recipes"
          >
            ✨ Unlock Magic Book
          </button>
          <small style={{ display: 'block', marginTop: '4px', opacity: 0.7 }}>
            Unlocks the magic book and all novice potion recipes
          </small>
        </div>
      )}

      {magicBookUnlocked && (
        <div className="devtools-control">
          <small style={{ opacity: 0.7 }}>
            Magic book is unlocked. Press M to open it in-game.
          </small>
        </div>
      )}
    </>
  );
};

/**
 * Farming Debug Section - controls for accelerating and testing crop growth
 */
const FarmingDebugSection: React.FC<{ onFarmUpdate?: () => void }> = ({ onFarmUpdate }) => {
  const [plotStats, setPlotStats] = useState({ total: 0, planted: 0, ready: 0 });

  // Update plot stats periodically
  useEffect(() => {
    const updateStats = () => {
      const currentMapId = mapManager.getCurrentMapId();
      if (!currentMapId) {
        setPlotStats({ total: 0, planted: 0, ready: 0 });
        return;
      }

      const plots = farmManager.getPlotsForMap(currentMapId);
      const planted = plots.filter(
        (p) =>
          p.state === FarmPlotState.PLANTED ||
          p.state === FarmPlotState.WATERED ||
          p.state === FarmPlotState.WILTING
      ).length;
      const ready = plots.filter((p) => p.state === FarmPlotState.READY).length;

      setPlotStats({
        total: plots.length,
        planted,
        ready,
      });
    };

    updateStats();
    const interval = setInterval(updateStats, 1000);
    return () => clearInterval(interval);
  }, []);

  const advanceTime = (ms: number) => {
    farmManager.debugAdvanceTime(ms);
    characterData.saveFarmPlots(farmManager.getAllPlots());
    onFarmUpdate?.();
    debugLog('DevTools', `Advanced farm time by ${ms / 1000}s`);
  };

  const resetAllPlots = () => {
    const currentMapId = mapManager.getCurrentMapId();
    if (!currentMapId) return;

    // Clear all plots for current map
    const allPlots = farmManager.getAllPlots();
    const otherMapPlots = allPlots.filter((plot) => plot.mapId !== currentMapId);
    farmManager.loadPlots(otherMapPlots);
    characterData.saveFarmPlots(otherMapPlots);
    onFarmUpdate?.();
    debugLog('DevTools', `Reset all farm plots for map: ${currentMapId}`);
  };

  return (
    <>
      <div className="devtools-status" style={{ marginBottom: '12px' }}>
        <p>
          <strong>Current Map Plots:</strong> {plotStats.total}
        </p>
        <p>
          <strong>Growing:</strong> {plotStats.planted} | <strong>Ready:</strong> {plotStats.ready}
        </p>
      </div>

      <div className="devtools-control">
        <label>Advance Growth Time</label>
        <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
          <button
            className="devtools-button"
            onClick={() => advanceTime(60 * 1000)}
            title="Advance by 1 minute"
          >
            +1 min
          </button>
          <button
            className="devtools-button"
            onClick={() => advanceTime(5 * 60 * 1000)}
            title="Advance by 5 minutes"
          >
            +5 min
          </button>
          <button
            className="devtools-button"
            onClick={() => advanceTime(60 * 60 * 1000)}
            title="Advance by 1 hour"
          >
            +1 hour
          </button>
        </div>
        <small style={{ display: 'block', marginTop: '4px', opacity: 0.7 }}>
          Also available: Press F6 to advance by 1 minute
        </small>
      </div>

      <div className="devtools-control" style={{ marginTop: '12px' }}>
        <button
          className="devtools-button devtools-reset"
          onClick={resetAllPlots}
          title="Clear all plots on this map"
        >
          Reset All Plots (This Map)
        </button>
        <small style={{ display: 'block', marginTop: '4px', opacity: 0.7 }}>
          Clears all crops and resets soil to fallow
        </small>
      </div>
    </>
  );
};

/**
 * Event Chains Debug Section - test YAML-based event chains
 */
const EventChainsDebugSection: React.FC = () => {
  const [, forceUpdate] = useState(0);
  const refresh = () => forceUpdate((n) => n + 1);

  const allChains = eventChainManager.getAllChains();
  const activeChains = eventChainManager.getActiveChains();
  const completedChains = eventChainManager.getCompletedChains();

  const handleStart = async (chainId: string) => {
    await eventChainManager.startChain(chainId);
    refresh();
  };

  const handleChoice = async (chainId: string, index: number) => {
    await eventChainManager.makeChoice(chainId, index);
    refresh();
  };

  const handleAdvance = async (chainId: string) => {
    const chain = eventChainManager.getChain(chainId);
    const progress = eventChainManager.getProgress(chainId);
    if (!chain || !progress) return;
    const stage = chain.stageMap.get(progress.currentStageId);
    if (stage?.next) {
      await eventChainManager.advanceToStage(chainId, stage.next);
      refresh();
    }
  };

  const handleReset = (chainId: string) => {
    eventChainManager.resetChain(chainId);
    refresh();
  };

  return (
    <>
      <div style={{ fontSize: '11px', opacity: 0.7, marginBottom: '8px' }}>
        {allChains.length} chain(s) loaded | {activeChains.length} active | {completedChains.length}{' '}
        completed
      </div>

      {allChains.map((chain) => {
        const progress = eventChainManager.getProgress(chain.id);
        const isActive = progress && !progress.completed;
        const isCompleted = progress?.completed;
        const currentStage = isActive
          ? eventChainManager.getChain(chain.id)?.stageMap.get(progress!.currentStageId)
          : null;
        const choices = isActive ? eventChainManager.getAvailableChoices(chain.id) : [];

        return (
          <div
            key={chain.id}
            style={{
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: '4px',
              padding: '8px',
              marginBottom: '8px',
              background: isCompleted
                ? 'rgba(0,180,0,0.1)'
                : isActive
                  ? 'rgba(0,120,255,0.1)'
                  : 'transparent',
            }}
          >
            <div style={{ fontWeight: 'bold', fontSize: '12px' }}>
              {isCompleted ? '\u2713 ' : isActive ? '\u25B6 ' : ''}
              {chain.title}
            </div>
            <div style={{ fontSize: '10px', opacity: 0.7 }}>
              {chain.type} | {chain.stages.length} stages | trigger: {chain.trigger.type}
            </div>

            {isActive && currentStage && (
              <div
                style={{
                  marginTop: '6px',
                  padding: '6px',
                  background: 'rgba(255,255,255,0.05)',
                  borderRadius: '3px',
                  fontSize: '11px',
                }}
              >
                <div style={{ fontWeight: 'bold' }}>Stage: {currentStage.id}</div>
                <div style={{ opacity: 0.8, marginTop: '2px' }}>{currentStage.text}</div>

                {choices.length > 0 && (
                  <div style={{ marginTop: '6px' }}>
                    <div style={{ fontSize: '10px', opacity: 0.7 }}>Choices:</div>
                    {choices.map((choice, i) => (
                      <button
                        key={i}
                        onClick={() => handleChoice(chain.id, i)}
                        style={{
                          display: 'block',
                          marginTop: '3px',
                          fontSize: '10px',
                          padding: '3px 8px',
                          cursor: 'pointer',
                          background: 'rgba(0,120,255,0.3)',
                          border: '1px solid rgba(0,120,255,0.5)',
                          borderRadius: '3px',
                          color: 'inherit',
                          width: '100%',
                          textAlign: 'left',
                        }}
                      >
                        {choice.text}
                        {choice.requires && (
                          <span style={{ opacity: 0.5 }}> (has requirements)</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {!choices.length && currentStage.next && (
                  <button
                    onClick={() => handleAdvance(chain.id)}
                    style={{
                      marginTop: '6px',
                      fontSize: '10px',
                      padding: '3px 8px',
                      cursor: 'pointer',
                    }}
                  >
                    Advance to: {currentStage.next}
                    {currentStage.waitDays ? ` (waits ${currentStage.waitDays} days)` : ''}
                  </button>
                )}
              </div>
            )}

            <div style={{ marginTop: '6px', display: 'flex', gap: '4px' }}>
              {!progress && (
                <button
                  onClick={() => handleStart(chain.id)}
                  style={{ fontSize: '10px', padding: '2px 8px', cursor: 'pointer' }}
                >
                  Start
                </button>
              )}
              {progress && (
                <button
                  onClick={() => handleReset(chain.id)}
                  style={{ fontSize: '10px', padding: '2px 8px', cursor: 'pointer' }}
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        );
      })}

      {allChains.length === 0 && (
        <div style={{ opacity: 0.5, fontStyle: 'italic' }}>
          No YAML event chains found in data/eventChains/
        </div>
      )}
    </>
  );
};

/**
 * Global Events Debug Section - test and trigger global events
 */
const GlobalEventsDebugSection: React.FC = () => {
  const [cachedEvents, setCachedEvents] = useState(globalEventManager.getEvents());
  const [publishing, setPublishing] = useState(false);
  const [lastAction, setLastAction] = useState('');
  const [selectedType, setSelectedType] = useState<SharedEventType>('discovery');

  const refreshEvents = async () => {
    await globalEventManager.forceRefresh();
    setCachedEvents(globalEventManager.getEvents());
    setLastAction('Refreshed events from Firebase');
  };

  const publishRandomEvent = async () => {
    setPublishing(true);
    const example = getRandomExampleEvent();
    const result = await globalEventManager.publishEvent(
      example.eventType,
      example.title,
      example.description,
      example.location,
      example.metadata
    );
    setCachedEvents(globalEventManager.getEvents());
    setLastAction(
      result
        ? `Published: "${example.title}" (${example.eventType})`
        : 'Failed to publish (offline?)'
    );
    setPublishing(false);
  };

  const publishTypedEvent = async (type: SharedEventType) => {
    setPublishing(true);
    const example = getRandomExampleEventByType(type);
    const result = await globalEventManager.publishEvent(
      example.eventType,
      example.title,
      example.description,
      example.location,
      example.metadata
    );
    setCachedEvents(globalEventManager.getEvents());
    setLastAction(
      result ? `Published: "${example.title}" (${type})` : 'Failed to publish (offline?)'
    );
    setPublishing(false);
  };

  const previewEvent = (event: ExampleGlobalEvent) => {
    setLastAction(
      `Preview: [${event.eventType}] "${event.title}" — ${event.contributorName} ${event.description}`
    );
  };

  const firebaseStatus = isFirebaseLoaded();

  // Event type counts
  const typeCounts: Record<string, number> = {};
  for (const e of cachedEvents) {
    typeCounts[e.eventType] = (typeCounts[e.eventType] || 0) + 1;
  }

  return (
    <>
      {/* Status */}
      <div className="devtools-status" style={{ marginBottom: '12px' }}>
        <p>
          <strong>Firebase:</strong> {firebaseStatus ? 'Connected' : 'Offline (stubs)'}
        </p>
        <p>
          <strong>Cached Events:</strong> {cachedEvents.length}
        </p>
        {Object.entries(typeCounts).length > 0 && (
          <p style={{ fontSize: '11px', opacity: 0.8 }}>
            {Object.entries(typeCounts)
              .map(([type, count]) => `${type}: ${count}`)
              .join(' | ')}
          </p>
        )}
      </div>

      {/* Quick Actions */}
      <div className="devtools-control">
        <label>Quick Actions</label>
        <div style={{ display: 'flex', gap: '8px', marginTop: '4px', flexWrap: 'wrap' }}>
          <button
            className="devtools-button"
            onClick={refreshEvents}
            title="Re-fetch events from Firebase"
          >
            Refresh
          </button>
          <button
            className="devtools-button"
            onClick={publishRandomEvent}
            disabled={publishing}
            title="Publish a random cosy example event"
          >
            {publishing ? 'Publishing...' : 'Random Event'}
          </button>
        </div>
      </div>

      {/* Publish by Type */}
      <div className="devtools-control" style={{ marginTop: '12px' }}>
        <label>Publish by Type</label>
        <div style={{ display: 'flex', gap: '4px', marginTop: '4px', flexWrap: 'wrap' }}>
          {(
            ['discovery', 'achievement', 'seasonal', 'community', 'mystery'] as SharedEventType[]
          ).map((type) => (
            <button
              key={type}
              className="devtools-button"
              onClick={() => publishTypedEvent(type)}
              disabled={publishing}
              title={`Publish a random ${type} event`}
              style={{ fontSize: '11px' }}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      {/* Example Events Browser */}
      <div className="devtools-control" style={{ marginTop: '12px' }}>
        <label>Browse Examples ({EXAMPLE_GLOBAL_EVENTS.length} templates)</label>
        <div style={{ display: 'flex', gap: '4px', marginTop: '4px', alignItems: 'center' }}>
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value as SharedEventType)}
            style={{ flex: 1 }}
          >
            <option value="discovery">Discovery</option>
            <option value="achievement">Achievement</option>
            <option value="seasonal">Seasonal</option>
            <option value="community">Community</option>
            <option value="mystery">Mystery</option>
          </select>
        </div>
        <div
          style={{
            marginTop: '8px',
            maxHeight: '120px',
            overflow: 'auto',
            background: '#1a1a2e',
            borderRadius: '4px',
            padding: '4px',
          }}
        >
          {EXAMPLE_GLOBAL_EVENTS.filter((e) => e.eventType === selectedType).map((event, i) => (
            <div
              key={i}
              onClick={() => previewEvent(event)}
              style={{
                padding: '4px 6px',
                fontSize: '11px',
                cursor: 'pointer',
                borderBottom: '1px solid #2a2a4e',
                lineHeight: 1.4,
              }}
              title="Click to preview"
            >
              <strong>{event.title}</strong>
              <br />
              <span style={{ opacity: 0.7 }}>
                {event.contributorName} {event.description}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Cached Events */}
      {cachedEvents.length > 0 && (
        <div className="devtools-control" style={{ marginTop: '12px' }}>
          <label>Recent Live Events</label>
          <div
            style={{
              maxHeight: '100px',
              overflow: 'auto',
              background: '#1a1a2e',
              borderRadius: '4px',
              padding: '4px',
            }}
          >
            {cachedEvents.slice(0, 10).map((event, i) => (
              <div
                key={i}
                style={{
                  padding: '3px 6px',
                  fontSize: '11px',
                  borderBottom: '1px solid #2a2a4e',
                  lineHeight: 1.3,
                }}
              >
                <span style={{ opacity: 0.5 }}>[{event.eventType}]</span>{' '}
                {event.contributorName || 'A traveller'} {event.description}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Last Action */}
      {lastAction && (
        <div style={{ marginTop: '8px', fontSize: '11px', opacity: 0.7, fontStyle: 'italic' }}>
          {lastAction}
        </div>
      )}
    </>
  );
};

/**
 * Mini-Games Debug Section — browse all registered mini-games, launch them,
 * and provide per-game dev helpers (e.g. art supplies for painting games).
 */
const MiniGamesDebugSection: React.FC<{
  onOpenMiniGame?: (miniGameId: string, triggerData: MiniGameTriggerData) => void;
}> = ({ onOpenMiniGame }) => {
  const allGames = getAllMiniGames();
  const [artStatus, setArtStatus] = useState('');

  const updateArtStatus = () => {
    const paintings = decorationManager.getAllPaintings();
    const localCount = getLocalPaintingCount();
    const hasEasel = decorationManager.getHasEasel();
    const hasCanvas = inventoryManager.hasItem('blank_canvas', 1);
    const unlocked = decorationManager.getUnlockedColours();
    setArtStatus(
      `Easel: ${hasEasel ? 'yes' : 'no'} | Canvas: ${hasCanvas ? 'yes' : 'no'} | ` +
        `Paints: ${unlocked.length} | Paintings: ${paintings.length} (${localCount}/${LOCAL_PAINTING_LIMIT} local)`
    );
  };

  useEffect(() => {
    updateArtStatus();
  }, []);

  const giveArtSupplies = () => {
    if (!decorationManager.getHasEasel()) {
      decorationManager.grantEasel();
      inventoryManager.addItem('easel', 1);
    }
    inventoryManager.addItem('blank_canvas', 5);
    const paintIds = [
      'paint_teal',
      'paint_yellow',
      'paint_violet',
      'paint_blue',
      'paint_red',
      'paint_green',
    ];
    for (const id of paintIds) {
      inventoryManager.addItem(id, 2);
    }
    const mgr = decorationManager as unknown as { craftedPaints: Set<string> };
    for (const id of paintIds) {
      mgr.craftedPaints.add(id);
    }
    characterData.save('decoration', decorationManager.getDecorationState());
    const inv = inventoryManager.getInventoryData();
    characterData.saveInventory(inv.items, inv.tools);
    updateArtStatus();
    debugLog('DevTools', 'Granted art supplies: easel, 5 canvases, 6 paint types (x2 each)');
  };

  // IDs that get the art supplies helper
  const artGameIds = new Set(['decoration-crafting', 'painting-easel']);
  const wreathGameIds = new Set(['wreath-making']);

  const giveWreathFlowers = () => {
    const flowers = [
      'moonpetal',
      'addersmeat',
      'frost_flower',
      'sakura_petal',
      'shrinking_violet',
      'wolfsbane',
      'crop_sunflower',
      'crop_strawberry',
      'crop_blackberry',
      'crop_blueberry',
      'rose_red_crop',
      'rose_crop',
      'feather',
      'crop_chili',
      'crop_onion',
      'vanilla',
      'dragonfly_wings',
      'ghost_lichen',
      'heather_sprig',
      'straw',
    ];
    for (const id of flowers) {
      inventoryManager.addItem(id, 3);
    }
    const inv = inventoryManager.getInventoryData();
    characterData.saveInventory(inv.items, inv.tools);
    debugLog('DevTools', 'Gave 3x each wreath flower (20 types)');
  };

  return (
    <>
      <div style={{ fontSize: '11px', opacity: 0.7, marginBottom: '8px' }}>
        {allGames.length} mini-game{allGames.length !== 1 ? 's' : ''} registered
      </div>

      {allGames.map((game) => {
        const check = miniGameManager.checkRequirements(game.id);
        const triggerLabel = game.triggers.placedItemId
          ? `placed: ${game.triggers.placedItemId}`
          : game.triggers.npcId
            ? `npc: ${game.triggers.npcId}`
            : game.triggers.inventoryItemId
              ? `item: ${game.triggers.inventoryItemId}`
              : 'manual';

        return (
          <div
            key={game.id}
            style={{
              border: '1px solid rgba(255,255,255,0.15)',
              borderRadius: '6px',
              padding: '8px 10px',
              marginBottom: '8px',
              background: 'rgba(255,255,255,0.03)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '18px' }}>{game.icon}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 'bold', fontSize: '12px' }}>{game.displayName}</div>
                <div style={{ fontSize: '10px', opacity: 0.6 }}>
                  {game.id} &middot; {triggerLabel}
                </div>
              </div>
              <span
                style={{
                  display: 'inline-block',
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  background: game.colour,
                  flexShrink: 0,
                }}
                title={game.colour}
              />
            </div>

            <div style={{ fontSize: '11px', opacity: 0.8, marginTop: '4px' }}>
              {game.description}
            </div>

            {/* Requirements & availability */}
            <div style={{ fontSize: '10px', opacity: 0.6, marginTop: '4px' }}>
              {game.requirements && game.requirements.length > 0 && (
                <span>
                  Requires:{' '}
                  {game.requirements
                    .map((r) => `${r.quantity}x ${r.itemId} (${r.consumeOn})`)
                    .join(', ')}
                  {' · '}
                </span>
              )}
              {game.availability?.seasons && (
                <span>Seasons: {game.availability.seasons.join(', ')} · </span>
              )}
              {game.availability?.timeOfDay && <span>Time: {game.availability.timeOfDay} · </span>}
              {game.customBackdrop ? 'Custom backdrop' : 'Standard backdrop'}
            </div>

            {/* Launch button */}
            {onOpenMiniGame && (
              <div style={{ marginTop: '6px', display: 'flex', gap: '6px', alignItems: 'center' }}>
                <button
                  className="devtools-button"
                  onClick={() =>
                    onOpenMiniGame(game.id, {
                      triggerType: 'direct',
                      ...(game.id === 'lava-leap' ? { extra: { playtest: true } } : {}),
                    })
                  }
                  style={{ fontSize: '11px' }}
                  title={
                    check.canPlay
                      ? `Launch ${game.displayName}`
                      : `Cannot launch: ${'reason' in check ? check.reason : 'unknown'}`
                  }
                >
                  {game.id === 'lava-leap' ? 'Try me' : 'Launch'}
                </button>
                {game.id === 'lava-leap' && (
                  <small>Fresh practice run; no saved progress or rewards.</small>
                )}
                {!check.canPlay && 'reason' in check && (
                  <span style={{ fontSize: '10px', color: '#f87171' }}>{check.reason}</span>
                )}
              </div>
            )}
          </div>
        );
      })}

      {allGames.length === 0 && (
        <div style={{ opacity: 0.5, fontStyle: 'italic' }}>
          No mini-games registered in minigames/registry.ts
        </div>
      )}

      {/* Art supplies helper — shown when art mini-games are registered */}
      {allGames.some((g) => artGameIds.has(g.id)) && (
        <div
          style={{
            borderTop: '1px solid rgba(255,255,255,0.1)',
            paddingTop: '10px',
            marginTop: '4px',
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 'bold', marginBottom: '4px' }}>
            Art Supplies Helper
          </div>
          <div style={{ fontSize: '10px', opacity: 0.7, marginBottom: '6px' }}>{artStatus}</div>
          <button
            className="devtools-button"
            onClick={giveArtSupplies}
            style={{ fontSize: '11px' }}
            title="Add easel, 5 canvases, and 6 paint types (x2 each)"
          >
            Give Art Supplies
          </button>
        </div>
      )}

      {/* Wreath supplies helper — shown when wreath mini-game is registered */}
      {allGames.some((g) => wreathGameIds.has(g.id)) && (
        <div
          style={{
            borderTop: '1px solid rgba(255,255,255,0.1)',
            paddingTop: '10px',
            marginTop: '4px',
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 'bold', marginBottom: '4px' }}>
            Wreath Supplies Helper
          </div>
          <div style={{ fontSize: '10px', opacity: 0.7, marginBottom: '6px' }}>
            Adds 3x each of 18 wreath flower types
          </div>
          <button
            className="devtools-button"
            onClick={giveWreathFlowers}
            style={{ fontSize: '11px' }}
            title="Add 3x each of moonpetal, addersmeat, frost flower, sakura, violet, wolfsbane, sunflower, strawberry, blackberry, blueberry, red rose, rose, feather, chili, onion, vanilla, dragonfly wings, ghost lichen"
          >
            Give Wreath Flowers
          </button>
        </div>
      )}
    </>
  );
};

/**
 * Debug Log Section - toggle gated console diagnostics (utils/debugLog.ts)
 */
const DebugLogSection: React.FC = () => {
  const [enabled, setEnabled] = useState(() => isDebugLogEnabled());

  const handleDebugLogToggle = (on: boolean) => {
    setDebugLogsEnabled(on);
    setEnabled(on);
  };

  return (
    <div className="devtools-section">
      <h3>Debug Logging</h3>
      <div className="devtools-control">
        <label>
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => handleDebugLogToggle(e.target.checked)}
          />{' '}
          Enable console diagnostics
        </label>
        <small style={{ display: 'block', marginTop: '4px', opacity: 0.7 }}>
          Gated console.log output (categories via ?debug=&lt;name&gt; or localStorage
          'twilight_debug'). Takes effect immediately; persists across reloads.
        </small>
      </div>
    </div>
  );
};

const DevTools: React.FC<DevToolsProps> = ({
  onClose,
  onFarmUpdate,
  onFairyFormToggle,
  isFairyForm = false,
  onOpenMiniGame,
}) => {
  const [activeTab, setActiveTab] = useState<
    'world' | 'audio' | 'gameplay' | 'events' | 'database' | 'cutscenes'
  >('world');

  const currentTime = TimeManager.getCurrentTime();
  const hasOverride = TimeManager.hasTimeOverride();
  const currentWeather = gameState.getWeather() || 'clear';
  const currentAutomaticWeather = gameState.getAutomaticWeather();
  const currentDriftSpeed = gameState.getWeatherDriftSpeed();

  const [season, setSeason] = useState<Season>(currentTime.season);
  const [day, setDay] = useState<number>(currentTime.day);
  const [hour, setHour] = useState<number>(currentTime.hour);
  const [weather, setWeather] = useState<WeatherType>(currentWeather);
  const [automaticWeather, setAutomaticWeather] = useState<boolean>(currentAutomaticWeather);
  const [driftSpeed, setDriftSpeed] = useState<number>(currentDriftSpeed);

  // Sync state when time changes externally
  useEffect(() => {
    const newTime = TimeManager.getCurrentTime();
    setSeason(newTime.season);
    setDay(newTime.day);
    setHour(newTime.hour);
  }, [currentTime]);

  useEffect(() => {
    setWeather(currentWeather);
  }, [currentWeather]);

  const handleSeasonChange = (newSeason: Season) => {
    setSeason(newSeason);
    TimeManager.setTimeOverride({ season: newSeason, day, hour });
  };

  const handleDayChange = (newDay: number) => {
    setDay(newDay);
    TimeManager.setTimeOverride({ season, day: newDay, hour });
  };

  const handleHourChange = (newHour: number) => {
    setHour(newHour);
    TimeManager.setTimeOverride({ season, day, hour: newHour });
  };

  const handleWeatherChange = (newWeather: WeatherType) => {
    setWeather(newWeather);
    gameState.setWeather(newWeather);
  };

  const handleAutomaticWeatherToggle = (enabled: boolean) => {
    setAutomaticWeather(enabled);
    gameState.setAutomaticWeather(enabled);
    debugLog('DevTools', `Automatic weather ${enabled ? 'enabled' : 'disabled'}`);
  };

  const handleDriftSpeedChange = (newSpeed: number) => {
    setDriftSpeed(newSpeed);
    gameState.setWeatherDriftSpeed(newSpeed);
    debugLog('DevTools', `Drift speed set to ${newSpeed}x`);
  };

  const handleResetToRealTime = () => {
    TimeManager.clearTimeOverride();
    const realTime = TimeManager.getCurrentTime();
    setSeason(realTime.season);
    setDay(realTime.day);
    setHour(realTime.hour);
  };

  // Use TimeManager's calculated time-of-day (single source of truth)
  const timeOfDay = TimeManager.getCurrentTime().timeOfDay;

  return (
    <div className="devtools-overlay">
      <div className="devtools-panel">
        <div className="devtools-header">
          <h2>Developer Tools</h2>
          <button className="devtools-close" onClick={onClose}>
            ×
          </button>
        </div>

        <div className="devtools-tabs">
          <button
            className={`devtools-tab ${activeTab === 'world' ? 'devtools-tab-active' : ''}`}
            onClick={() => setActiveTab('world')}
          >
            World
          </button>
          <button
            className={`devtools-tab ${activeTab === 'audio' ? 'devtools-tab-active' : ''}`}
            onClick={() => setActiveTab('audio')}
          >
            Audio
          </button>
          <button
            className={`devtools-tab ${activeTab === 'gameplay' ? 'devtools-tab-active' : ''}`}
            onClick={() => setActiveTab('gameplay')}
          >
            Gameplay
          </button>
          <button
            className={`devtools-tab ${activeTab === 'events' ? 'devtools-tab-active' : ''}`}
            onClick={() => setActiveTab('events')}
          >
            Events
          </button>
          <button
            className={`devtools-tab ${activeTab === 'database' ? 'devtools-tab-active' : ''}`}
            onClick={() => setActiveTab('database')}
          >
            Database
          </button>
          <button
            className={`devtools-tab ${activeTab === 'cutscenes' ? 'devtools-tab-active' : ''}`}
            onClick={() => setActiveTab('cutscenes')}
          >
            Cutscenes
          </button>
        </div>

        <div className="devtools-content">
          {activeTab === 'database' && (
            <React.Suspense fallback={null}>
              <DevToolsDatabase />
            </React.Suspense>
          )}

          {activeTab === 'world' && (
            <>
              {hasOverride && <div className="devtools-warning">⚠️ Time Override Active</div>}

              <div className="devtools-section">
                <h3>Time Control</h3>

                <div className="devtools-control">
                  <label>Season</label>
                  <select
                    value={season}
                    onChange={(e) => handleSeasonChange(e.target.value as Season)}
                  >
                    <option value={Season.SPRING}>Spring</option>
                    <option value={Season.SUMMER}>Summer</option>
                    <option value={Season.AUTUMN}>Autumn</option>
                    <option value={Season.WINTER}>Winter</option>
                  </select>
                </div>

                <div className="devtools-control">
                  <label>Day ({day} of 7)</label>
                  <input
                    type="range"
                    min="1"
                    max="7"
                    value={day}
                    onChange={(e) => handleDayChange(parseInt(e.target.value))}
                  />
                  <span className="devtools-value">{day}</span>
                </div>

                <div className="devtools-control">
                  <label>
                    Hour ({hour}:00 - {timeOfDay})
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="23"
                    value={hour}
                    onChange={(e) => handleHourChange(parseInt(e.target.value))}
                  />
                  <span className="devtools-value">{hour}:00</span>
                </div>

                <button className="devtools-button devtools-reset" onClick={handleResetToRealTime}>
                  Reset to Real Time
                </button>
              </div>

              <div className="devtools-section">
                <h3>Weather Control</h3>

                <div className="devtools-control">
                  <label>
                    <input
                      type="checkbox"
                      checked={automaticWeather}
                      onChange={(e) => handleAutomaticWeatherToggle(e.target.checked)}
                    />{' '}
                    Automatic Weather
                  </label>
                  <small style={{ display: 'block', marginTop: '4px', opacity: 0.7 }}>
                    {automaticWeather
                      ? 'Weather changes automatically based on season'
                      : 'Manual weather control'}
                  </small>
                </div>

                <div className="devtools-control">
                  <label>Current Weather</label>
                  <select
                    value={weather}
                    onChange={(e) => handleWeatherChange(e.target.value as WeatherType)}
                    disabled={automaticWeather}
                  >
                    <option value="clear">Clear</option>
                    <option value="rain">Rain</option>
                    <option value="snow">Snow</option>
                    <option value="fog">Fog</option>
                    <option value="mist">Mist</option>
                    <option value="storm">Storm</option>
                    <option value="cherry_blossoms">Cherry Blossoms</option>
                  </select>
                  {automaticWeather && (
                    <small style={{ display: 'block', marginTop: '4px', opacity: 0.7 }}>
                      Disable automatic weather to manually change
                    </small>
                  )}
                </div>

                <div className="devtools-control">
                  <label>Drift Speed ({driftSpeed.toFixed(1)}x)</label>
                  <input
                    type="range"
                    min="0.1"
                    max="5.0"
                    step="0.1"
                    value={driftSpeed}
                    onChange={(e) => handleDriftSpeedChange(parseFloat(e.target.value))}
                  />
                  <span className="devtools-value">{driftSpeed.toFixed(1)}x</span>
                  <small style={{ display: 'block', marginTop: '4px', opacity: 0.7 }}>
                    Controls particle and fog drift speed (0.1x = slow, 5x = fast)
                  </small>
                </div>
              </div>

              <DebugLogSection />

              <div className="devtools-section">
                <h3>Current Status</h3>
                <div className="devtools-status">
                  <p>
                    <strong>Season:</strong> {season}
                  </p>
                  <p>
                    <strong>Day:</strong> {day} of 7
                  </p>
                  <p>
                    <strong>Time:</strong> {hour}:00 ({timeOfDay})
                  </p>
                  <p>
                    <strong>Weather:</strong> {weather.charAt(0).toUpperCase() + weather.slice(1)}
                  </p>
                </div>
              </div>
            </>
          )}

          {activeTab === 'audio' && (
            <>
              <div className="devtools-section">
                <h3>Volume Control</h3>
                <AudioDebugSection />
              </div>

              <div className="devtools-section">
                <h3>Audio Effects</h3>
                <AudioEffectsSection />
              </div>
            </>
          )}

          {activeTab === 'gameplay' && (
            <>
              <div className="devtools-section">
                <h3>Farming Debug</h3>
                <FarmingDebugSection onFarmUpdate={onFarmUpdate} />
              </div>

              <div className="devtools-section">
                <h3>Mini-Games</h3>
                <MiniGamesDebugSection onOpenMiniGame={onOpenMiniGame} />
              </div>

              <div className="devtools-section">
                <h3>Magic</h3>
                <MagicDebugSection />
              </div>

              <div className="devtools-section">
                <h3>Transformations</h3>
                <div className="devtools-control">
                  <label>
                    <input
                      type="checkbox"
                      checked={isFairyForm}
                      onChange={(e) => onFairyFormToggle?.(e.target.checked)}
                    />{' '}
                    Fairy Form
                  </label>
                  <small style={{ display: 'block', marginTop: '4px', opacity: 0.7 }}>
                    {isFairyForm ? 'Transformed into a fairy (tiny size)' : 'Normal human form'}
                  </small>
                </div>
              </div>

              <div className="devtools-section">
                <h3>Inventory Debug</h3>
                <div className="devtools-control">
                  <label>Give Test Items</label>
                  <div style={{ display: 'flex', gap: '8px', marginTop: '4px', flexWrap: 'wrap' }}>
                    <button
                      className="devtools-button"
                      onClick={() => {
                        handleF9();
                        debugLog(
                          'DevTools',
                          'Gave magical ingredients, cooking items, crops, and potions'
                        );
                      }}
                      title="5x each: magical ingredients, cooking items, crops, and sample potions"
                    >
                      Give All Debug Items
                    </button>
                    <button
                      className="devtools-button"
                      onClick={() => {
                        gameState.addGold(500);
                        debugLog('DevTools', 'Added 500 gold');
                      }}
                      title="Add 500 gold"
                    >
                      +500 Gold
                    </button>
                  </div>
                  <small style={{ display: 'block', marginTop: '4px', opacity: 0.7 }}>
                    Also available: Press F9 for debug items
                  </small>
                </div>
              </div>
            </>
          )}

          {activeTab === 'events' && (
            <>
              <div className="devtools-section">
                <h3>Global Events</h3>
                <GlobalEventsDebugSection />
              </div>

              <div className="devtools-section">
                <h3>Event Chains (YAML)</h3>
                <EventChainsDebugSection />
              </div>
            </>
          )}

          {activeTab === 'cutscenes' && (
            <>
              <div className="devtools-section">
                <h3>Registered Cutscenes ({ALL_CUTSCENES.length})</h3>
                <small style={{ display: 'block', marginBottom: '8px', opacity: 0.7 }}>
                  Force-plays cutscenes bypassing requirements and playOnce checks. Closes DevTools
                  automatically.
                </small>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {ALL_CUTSCENES.map((cutscene) => (
                    <div
                      key={cutscene.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '6px 8px',
                        background: 'rgba(255,255,255,0.05)',
                        borderRadius: '4px',
                      }}
                    >
                      <div style={{ flex: 1 }}>
                        <strong>{cutscene.name}</strong>
                        <small style={{ display: 'block', opacity: 0.6, marginTop: '2px' }}>
                          {cutscene.id} &middot; {cutscene.trigger.type} &middot;{' '}
                          {cutscene.scenes.length} scenes
                          {cutscene.playOnce ? ' &middot; play-once' : ''}
                        </small>
                      </div>
                      <button
                        className="devtools-button"
                        onClick={() => {
                          cutsceneManager.forceStartCutscene(cutscene.id);
                          onClose();
                        }}
                      >
                        Play
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="devtools-footer">
          <p>
            Press <kbd>F4</kbd> to close
          </p>
        </div>
      </div>
    </div>
  );
};

export default DevTools;
