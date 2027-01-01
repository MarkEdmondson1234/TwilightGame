import PinnedQuest from './components/PinnedQuest';
import VillageNews from './components/VillageNews';
import { useVillageNews } from './hooks/useVillageNews';
import ActivityInvitation from './components/ActivityInvitation';
import { canSkiHere } from './utils/activityDiscovery';
import {
  getPlayerBodyFraction,
  playerGroundingOffset,
  isOutsideMobileShopFloor,
} from './utils/playerGrounding';
import React, { useState, useEffect, useRef, useCallback, useMemo, Suspense, lazy } from 'react';
import {
  TILE_SIZE,
  PLAYER_SIZE,
  USE_PIXI_RENDERER,
  STAMINA,
  TIMING,
  SHARED_FARM_MAP_IDS,
} from './constants';
import { type Position, Direction, type NPC } from './types';
import { usePixiRenderer } from './hooks/usePixiRenderer';
import { useNeighbourDownloads } from './hooks/useDownloadAhead';
import HUD from './components/HUD';
import DebugOverlay from './components/DebugOverlay';
import CharacterCreator from './components/CharacterCreator';
import { getCachedPerformanceSettings } from './utils/performanceTier';
import PortraitPlayPrompt from './components/PortraitPlayPrompt';
import SplashScreen from './components/SplashScreen';
import { getSplashLocationName } from './utils/splashLocation';
import TouchControls from './components/TouchControls';
import UnifiedDialogueBox from './components/dialogue/UnifiedDialogueBox';
import HelpBrowser from './components/HelpBrowser';
import { useReportView } from './hooks/useReportView';
import SpriteMetadataEditor from './components/SpriteMetadataEditor/SpriteMetadataEditor';
import Bookshelf from './components/Bookshelf';
import { initializeGameCore, initializeGameAssets } from './utils/gameInitializer';
import { mapManager } from './maps/MapManager';
import { transitionToMap } from './maps';
import {
  getValidationErrors,
  hasValidationErrors,
  type MapValidationError,
} from './maps/gridParser';
import { gameState, type CharacterCustomization } from './GameState';
import { useTouchDevice } from './hooks/useTouchDevice';
import { useKeyboardControls } from './hooks/useKeyboardControls';
import { useTouchControls } from './hooks/useTouchControls';
import { useCollisionDetection } from './hooks/useCollisionDetection';
import { useMovementController } from './hooks/useMovementController';
import { useInteractionController } from './hooks/useInteractionController';
import { useEnvironmentController } from './hooks/useEnvironmentController';
import { useMultiplayerController } from './hooks/useMultiplayerController';
import { getLocalAppearance } from './multiplayer/localAppearance';
import { useChatController } from './hooks/useChatController';
import { useSharedPlacedItemsController } from './hooks/useSharedPlacedItemsController';
import { useGiftsController } from './hooks/useGiftsController';
import { useNpcSpeechController } from './hooks/useNpcSpeechController';
import { useBattleController } from './hooks/useBattleController';
import { useEventChainUI } from './hooks/useEventChainUI';
import { EventChainPopup } from './components/EventChainPopup';
import { useAmbientVFX } from './hooks/useAmbientVFX';
import { useCharacterSprites, getPlayerSpriteInfo } from './hooks/useCharacterSprites';
import { useViewFrame } from './hooks/useViewFrame';
import {
  usePinchZoom,
  getZoomLimitsForRoom,
  getCoverZoom,
  DEFAULT_MIN_ZOOM,
} from './hooks/usePinchZoom';
import { useBrowserZoomLock } from './hooks/useBrowserZoomLock';
import { useBrowserZoom } from './hooks/useBrowserZoom';
import { useViewportCulling } from './hooks/useViewportCulling';
import { useUIState } from './hooks/useUIState';
import { useGameEvents } from './hooks/useGameEvents';
import { eventBus, GameEvent } from './utils/EventBus';
import { calculateViewportScale, DEFAULT_REFERENCE_VIEWPORT } from './hooks/useViewportScale';
import { getRoomArtworkSize, getRoomCoverScale } from './utils/backgroundRoomLayout';
import { getMobileInteriorFraming, getRoomHeightFitZoom } from './utils/mobileInteriorFraming';
import {
  getCameraOverscroll,
  getTouchLayout,
  getTouchLayoutTier,
  getWorldMinZoom,
  isCompactTouchLayout,
} from './utils/touchLayout';
import { useTouchIdle } from './hooks/useTouchIdle';
import { takeMovementHint, useDpadHidden } from './utils/dpadPreference';
import HomeScreenCard from './components/HomeScreenCard';
import { useSaveReminder } from './hooks/useSaveReminder';
import SaveReminder from './components/SaveReminder';
import SaveConflict from './components/SaveConflict';
import { startPlayTracking } from './utils/playActivity';
import { shouldAutoResume } from './utils/homeScreen';
import { getSplashResume } from './utils/splashResume';
import { DEFAULT_CHARACTER } from './utils/characterSprites';
import { getPortraitSprite } from './utils/portraitSprites';
import { handleDialogueAction } from './utils/dialogueHandlers';
import { recordBeaten } from './utils/beatenToday';
import { handleOpenCooking } from './utils/actionHandlers';
import { getLavaLakeAnchor, getTileCoords } from './utils/mapUtils';
import { chooseLavaEntranceTile, openLavaEntranceAt } from './utils/lavaEntrance';
import { getRestingFurnitureEffect, type RestEffect } from './utils/furnitureRest';
import { buildInventoryActions, hasInventoryActions } from './utils/inventoryActions';
import { npcManager } from './NPCManager';
import { farmManager } from './utils/farmManager';
import { magicManager } from './utils/MagicManager';
import { npcGardenManager } from './utils/NpcGardenManager';
import { audioManager } from './utils/AudioManager';
import { cookingManager } from './utils/CookingManager';
import { FOOD_TO_RECIPE_ID } from './data/recipes';
import { characterData } from './utils/CharacterData';
import { staminaManager } from './utils/StaminaManager';
import { photoAlbumManager } from './utils/photoAlbumManager';
import { TimeManager } from './utils/TimeManager';
import { fairyAttractionManager } from './utils/fairyAttractionManager';
import {
  Z_PLAYER,
  Z_TILE_BACKGROUND,
  Z_INVENTORY_RADIAL_MENU,
  Z_LOADING,
  Z_CUTSCENE_PROGRESS,
  Z_FULL_SCREEN_EFFECT,
  zClass,
} from './zIndex';
import { howToJoinIn, isLookingOnly } from './firebase/guestAccess';
import { getAuthService } from './firebase/safe';
import { iconAssets } from './iconAssets';
import GameUIControls from './components/GameUIControls';
import DebugCollisionBoxes from './components/DebugCollisionBoxes';
import TransitionIndicators from './components/TransitionIndicators';
import { activateTransitionIndicator } from './utils/activateTransitionIndicator';
import MiniGameLocationIndicators from './components/MiniGameLocationIndicators';
import CookingStationIndicators from './components/CookingStationIndicators';
import NPCInteractionIndicators from './components/NPCInteractionIndicators';
import TileRenderer from './components/TileRenderer';
// BackgroundSprites and ForegroundSprites removed - now rendered by PixiJS SpriteLayer
import PlacedItems from './components/PlacedItems';
import NPCRenderer from './components/NPCRenderer';
import RemotePlayerOverlay from './components/RemotePlayerOverlay';
import EmoteWheel from './components/EmoteWheel';
import ChatPanel from './components/ChatPanel';
import BattleSpectator from './components/BattleSpectator';
import PresenceIndicator from './components/PresenceIndicator';
import Inventory, { type InventoryItem } from './components/Inventory';
import QuickSlotBar from './components/QuickSlotBar';
import CutscenePlayer from './components/CutscenePlayer';
import { cutsceneManager } from './utils/CutsceneManager';
import { seasonalEventManager } from './utils/SeasonalEventManager';
import { harvestFeastManager } from './utils/HarvestFeastManager';
import { wreathWorkshopManager } from './utils/WreathWorkshopManager';
import { snowAngelManager } from './utils/SnowAngelManager';
import { snowmanManager } from './utils/SnowmanManager';
import FarmActionAnimation from './components/FarmActionAnimation';
import SplashEffect from './components/SplashEffect';
import { ALL_CUTSCENES, getCutsceneById } from './data/cutscenes';
import { markTitleExit, recordSessionFrame, setDiagnosticView } from './utils/sessionDiagnostics';
import { performanceMonitor } from './utils/PerformanceMonitor';
import AmbientClouds from './components/AmbientClouds';
import BrewingInterface from './components/BrewingInterface';
import MiniGameHost from './components/MiniGameHost';
import ConfirmMiniGameModal from './components/ConfirmMiniGameModal';
import { miniGameManager } from './minigames/MiniGameManager';
import { useMiniGamePreload } from './hooks/useMiniGamePreload';
import type DevToolsPanel from './components/DevTools';
import { CottageBook } from './components/book';
import Toast, { useToast } from './components/Toast';
import CameraOverlay from './components/CameraOverlay';
import PhotoViewer from './components/PhotoViewer';
import RadialMenu from './components/RadialMenu';
import { StaminaBar } from './components/StaminaBar';
import { RestIndicator } from './components/RestIndicator';
import { DestinationMarker } from './components/DestinationMarker';
import { useMouseControls, type MouseClickInfo } from './hooks/useMouseControls';
import { useMouseHover } from './hooks/useMouseHover';
import { inventoryManager } from './utils/inventoryManager';
import { captureGameViewport } from './utils/cameraCapture';
import { CAMERA, MULTIPLAYER } from './constants';
import type { Photo } from './types';
import { convertInventoryToUI } from './utils/inventoryUIHelper';
import ShopUI from './components/ShopUI';
import FurnitureCatalogueUI from './components/FurnitureCatalogueUI';
import GiftModal, { type GiftResult } from './components/GiftModal';
import TravelStops from './components/TravelStops';
import { useLavaLevels } from './hooks/useLavaLevels';
import { useTravelStops } from './hooks/useTravelStops';
import BasketModal from './components/BasketModal';
import HarvestFeastModal from './components/HarvestFeastModal';
import GlamourModal from './components/GlamourModal';
import { applyPotionEffect, type MagicEffectCallbacks, type SizeTier } from './utils/MagicEffects';
import {
  onFirstMeetingComplete as onFairyQueenFirstMeeting,
  grantFairyFormPotion,
} from './data/questHandlers/fairyQueenHandler';
import {
  startWizardTrialsStrength,
  resetWizardTrialsStrengthIfActive,
  restartWizardTrialsStrength,
} from './data/questHandlers/wizardTrialsStrengthHandler';
import { startWizardTrialsPatience } from './data/questHandlers/wizardTrialsPatienceHandler';
import { spawnWizardTrialsMordecaiIfAbsent } from './utils/npcs/mine';
import { getItem, ItemCategory } from './data/items';
import { DEFAULT_OUTFIT } from './utils/characterOutfits';
import { type WeatherType } from './data/weatherConfig';
import { useVFX } from './hooks/useVFX';
import VFXRenderer from './components/VFXRenderer';
import VFXTestPanel from './components/VFXTestPanel';
import YuleTimer from './components/YuleTimer';
import { yuleCelebrationManager, YULE_MUM_GREETING } from './utils/YuleCelebrationManager';
import { YULE_NPC_CONFIGS } from './data/yuleCelebration';
import { useProximityQuestTriggers } from './hooks/useProximityQuestTriggers';
import { debugLog } from './utils/debugLog';
import { reportMessageOnce } from './utils/errorReporting';

// Developer panel (F4): fetched when opened. A failed fetch (a tab left open across
// a deploy) shows nothing rather than taking the game down.
const DevTools = lazy(() =>
  import('./components/DevTools').catch(() => ({ default: (() => null) as typeof DevToolsPanel }))
);

/**
 * Find the nearest clear MINE_FLOOR tile to an origin position.
 * Used to place the lava entrance adjacent to a defeated goblin.
 * Searches outward in a spiral, skipping non-floor and existing transition tiles.
 */
// ═════════════════════════════════════════════════════════════════════════════
//  App.tsx — top-level game component (~2,650 lines).
//
//  This file is large and has resisted splitting: its state, effects and render
//  tree are tightly coupled. Until it is broken up, use this map — and the golden
//  rule below — to work in it without making it worse.
//
//  ── GOLDEN RULE: ADD LOGIC TO A HOOK, NOT TO THIS FILE ───────────────────────
//  Most systems already live in a dedicated hook. App.tsx should mostly WIRE them
//  together and render. If your change fits one of these, put it there and only
//  touch App.tsx to connect it:
//    movement / pathfinding / animation ......... hooks/useMovementController.ts
//    clicks / NPC dialogue / radial menu / farm . hooks/useInteractionController.ts
//    weather / time-of-day / ambient audio ...... hooks/useEnvironmentController.ts
//    keyboard / touch / mouse input ............. hooks/use{Keyboard,Touch,Mouse}Controls.ts
//    manager → React re-render plumbing ......... hooks/useGameEvents.ts
//    PixiJS layers / rendering .................. hooks/usePixiRenderer.ts, utils/pixi/*
//    interaction options offered at a tile ...... utils/interactions/ (add a provider)
//
//  ── WHERE THINGS ARE (grep the symbol — line numbers drift, these do not) ────
//    Map init / loading screen .... isMapInitialized, mapErrors, "Phase 2: Slow asset"
//    Game loop (rAF) .............. gameLoop, animationFrameId, lastFrameTime
//    Camera / viewport / culling .. viewportScale, effectiveGridOffset,
//                                   effectiveTileSize, visibleRange, isCompactMode
//                                   (per frame: useViewFrame → viewFrameRef; React's
//                                   cameraX/effectiveGridOffset are a ~10 Hz snapshot)
//    Cutscenes .................... isCutscenePlaying, handleLoadingCutsceneComplete
//    Inventory .................... inventoryItems, handleFoodEat, handleInventoryReorder
//    Potions / magic / fairy form . handlePotionUse, isFairyFormFading, fairyFormTimersRef
//    Photos ....................... photoCount, viewingPhoto, handleTakePhoto
//    NPC dialogue / shop / combat . activeNPC, allNPCs, "Freeze/unfreeze NPC", "shop UI"
//    Yule celebration ............. isYuleCelebrationActive, yuleNpcWishes, yule*
//    Render tree .................. the `return (` near the bottom; each sub-tree is
//                                   banner-commented (TileRenderer, NPCRenderer,
//                                   PlacedItems, HUD, modals, …)
//
//  ── EDITING SAFELY ──────────────────────────────────────────────────────────
//   • Read docs/ARCHITECTURE_GOTCHAS.md before touching the coordinate pipeline
//     (effectiveGridOffset must stay in pre-zoom stage pixels) or ambient audio (each effect stops
//     only its own sound). Effect ordering and dependency arrays matter here.
//   • playerPos / cameraX / direction here are React's throttled SNAPSHOT of the
//     player (≤10 Hz while walking). Anything per frame reads playerPosRef /
//     viewFrameRef instead — never add a per-frame setState on the player.
//   • No test exercises this component at runtime and main auto-deploys — verify
//     visually with `make dev` after any change.
//   • Don't grow this file. New system → new hook (see the golden rule).
// ═════════════════════════════════════════════════════════════════════════════

const App: React.FC = () => {
  // Counted, not timed: how often this 3,000-line component commits is the
  // single best proxy for CPU cost per frame, and it reads the same on every
  // machine (see WorkCounters in utils/PerformanceMonitor.ts). An effect with
  // no dependencies runs once per commit; counting in the render body would
  // double-count under StrictMode's development double render.
  useEffect(() => {
    performanceMonitor.count('appRenders');
  });
  // Consolidated UI overlay state (inventory, cooking, shop, etc.)
  const { ui, openUI, closeUI, closeAllUI, toggleUI, isAnyBookOpen, isAnyUIOpen } = useUIState();

  // Title screen shown before anything else. Purely a UI gate — game asset
  // loading (the effect a few lines below) already starts on mount regardless,
  // so by the time the player clicks Play a returning session may already be
  // ready to go straight into gameplay.
  const [helpInitialTab, setHelpInitialTab] = useState('getting-started');
  const [autoResume] = useState(() =>
    shouldAutoResume(
      getSplashResume(gameState.getSelectedCharacter(), TimeManager.getCurrentTime())
    )
  );
  const [showSplashScreen, setShowSplashScreen] = useState(!autoResume);

  const [isMapInitialized, setIsMapInitialized] = useState(false);
  const [mapErrors, setMapErrors] = useState<MapValidationError[]>([]); // Map validation errors to display
  const [characterVersion, setCharacterVersion] = useState(0); // Track character changes
  const [isCutscenePlaying, setIsCutscenePlaying] = useState(false); // Track cutscene state

  // Which furniture the player is resting on, for the drifting "z"s and the stamina bar.
  // The game loop recomputes this every frame; the ref lets it skip the setState unless
  // the answer actually changed.
  const [restingEffect, setRestingEffect] = useState<RestEffect | null>(null);
  const restingEffectRef = useRef<RestEffect | null>(null);

  // Loading-screen cutscene state
  // Defaults to true (not false!) so the black loading overlay covers the very
  // first paint, before the mount effect below has decided whether a season
  // cutscene is actually due — otherwise interaction prompts near the player's
  // spawn point can render and be clickable for a frame before that effect
  // resolves (issue #17). The effect flips this back to false immediately when
  // no cutscene is due this session.
  const [isLoadingCutscene, setIsLoadingCutscene] = useState(true); // Overall loading-cutscene mode
  const loadingCutsceneDoneRef = useRef(false); // Cutscene animation has ended
  const [loadingProgress, setLoadingProgress] = useState(0); // 0-1 combined loading progress

  // Load player location from saved state
  const savedLocation = gameState.getPlayerLocation();
  const [currentMapId, setCurrentMapId] = useState<string>(savedLocation.mapId);
  // Always-fresh mirror of currentMapId for closures captured once at mount (e.g. the
  // stamina-exhaustion teleportHome callback below), which would otherwise keep reading
  // the boot-time map id forever instead of the player's actual map when they collapse.
  const currentMapIdRef = useRef(currentMapId);
  currentMapIdRef.current = currentMapId;
  const [isDebugOpen, setDebugOpen] = useState(false);
  const [showCollisionBoxes, setShowCollisionBoxes] = useState(false); // Toggle collision box overlay
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]); // Player inventory items
  const [selectedItemSlot, setSelectedItemSlot] = useState<number | null>(null); // Currently selected inventory slot
  const [inventoryRadialMenu, setInventoryRadialMenu] = useState<{
    position: { x: number; y: number };
    item: InventoryItem;
    slotIndex: number;
    mode?: 'confirmDelete';
  } | null>(null);
  const [renderVersion, setRenderVersion] = useState(0); // Increments to force tile re-renders (for cache busting)

  /**
   * Open an item's action menu — right-click on desktop, long-press on touch.
   *
   * Shared by the inventory grid and the quick slot bar, which show the same slots and
   * must not disagree about what an item can do. An item with nothing to offer beyond
   * plain selection just gets selected, rather than opening a one-entry menu.
   */
  const openItemActionMenu = useCallback(
    (item: InventoryItem, slotIndex: number, at: { clientX: number; clientY: number }) => {
      if (!hasInventoryActions(item.id)) {
        setSelectedItemSlot(slotIndex);
        return;
      }
      setInventoryRadialMenu({ position: { x: at.clientX, y: at.clientY }, item, slotIndex });
    },
    []
  );

  // The quick slot bar and the HUD are memoised (PERFORMANCE_MOBILE_PLAN.md
  // §5 M10), which only holds if what they are handed keeps its identity: the
  // nine-slot slice is memoised on the inventory, and the handlers below are
  // stable. An inline arrow or a fresh `.slice()` here re-renders them on every
  // one of App's ~10 commits a second while the player walks.
  const quickSlotItems = useMemo(() => inventoryItems.slice(0, 9), [inventoryItems]);
  const handleQuickSlotContextMenu = useCallback(
    (slotIndex: number, at: { clientX: number; clientY: number }) => {
      // The bar shows the first nine inventory slots, so its index is the slot index.
      const item = inventoryItems[slotIndex];
      if (item) openItemActionMenu(item, slotIndex, at);
    },
    [inventoryItems, openItemActionMenu]
  );
  const cameraOwned = useMemo(
    () => inventoryItems.some((item) => item.id === 'camera'),
    [inventoryItems]
  );

  // Yule celebration state
  const [isYuleCelebrationActive, setIsYuleCelebrationActive] = useState(false);
  const [yuleNpcWishes, setYuleNpcWishes] = useState<Record<string, string>>({});
  const [yuleGiftsReceived, setYuleGiftsReceived] = useState<Set<string>>(new Set());
  const [isYuleBlackout, setIsYuleBlackout] = useState(false);
  const [yuleBlackoutOpacity, setYuleBlackoutOpacity] = useState(0);
  const [yuleThoughtBubbleIndex, setYuleThoughtBubbleIndex] = useState(0);

  // Camera: track photo count to pass to CameraOverlay
  const [photoCount, setPhotoCount] = useState(() => inventoryManager.getPhotos().length);
  // Photo currently open in the full-screen viewer (from inventory double-click)
  const [viewingPhoto, setViewingPhoto] = useState<Photo | null>(null);

  // Shared state for NPC interactions (used by both MovementController and InteractionController)
  const [activeNPC, setActiveNPC] = useState<string | null>(null);

  // Gift reaction dialogue context - set when gift is given, cleared when dialogue closes
  const [giftReactionContext, setGiftReactionContext] = useState<{
    npcId: string;
    reaction: 'loved' | 'liked' | 'neutral' | 'disliked';
    dialogueNodeId?: string;
  } | null>(null);

  // Event-driven triggers for re-rendering (managed by EventBus subscriptions)
  const { farmUpdateTrigger, npcUpdateTrigger, placedItemsUpdateTrigger } = useGameEvents();

  // Environment state (passed to EnvironmentController, kept here due to usePixiRenderer dependency)
  const [currentWeather, setCurrentWeather] = useState<WeatherType>(gameState.getWeather());
  const [timeOfDay, setTimeOfDay] = useState<'day' | 'night'>(() => {
    const time = TimeManager.getCurrentTime();
    return time.timeOfDay === 'Day' ? 'day' : 'night';
  });

  const isTouchDevice = useTouchDevice();

  // Game container ref for click detection
  const gameContainerRef = useRef<HTMLDivElement | null>(null);

  // Track viewport dimensions for responsive scaling (updates on resize/zoom).
  // Declared here (rather than down with the other viewport-driven memos) so
  // the zoom-limits computation below — which needs it for coverZoom — can use it.
  const [viewportSize, setViewportSize] = useState({
    width: typeof window !== 'undefined' ? window.innerWidth : 1920,
    height: typeof window !== 'undefined' ? window.innerHeight : 1080,
  });

  // Listen for viewport changes (resize, zoom)
  useEffect(() => {
    const handleResize = () => {
      setViewportSize({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const currentMap = mapManager.getCurrentMap();
  // Room framing policy on touch devices lives in utils/mobileInteriorFraming.ts.
  const interiorFraming = getMobileInteriorFraming(
    currentMapId,
    isTouchDevice,
    viewportSize.height
  );
  const isMobileInteriorCamera = interiorFraming.enabled;
  const interiorControlInset = interiorFraming.reservedInset;
  const roomViewport = useMemo(
    () => ({
      width: viewportSize.width,
      height: viewportSize.height - interiorControlInset,
    }),
    [viewportSize, interiorControlInset]
  );
  // Browser page-zoom factor relative to load (1.0 = normal). Keeps the
  // viewportScale memo below invariant to browser zoom — see useBrowserZoom.
  const browserZoom = useBrowserZoom();

  // Calculate viewport scale for background-image rooms
  // This scales the entire room (image, grid, characters) to fit the viewport
  // IMPORTANT: Only scale UP on large screens, never scale down on small screens
  const viewportScale = useMemo((): number => {
    if (!currentMap?.renderMode || currentMap.renderMode !== 'background-image') {
      return 1.0; // No scaling for tiled maps
    }

    // Divide the browser-zoom factor back out of the viewport dimensions before
    // fitting. Browser zoom shrinks innerWidth/innerHeight (CSS px), which would
    // otherwise drag viewportScale toward its 1.0 floor and cancel the zoom on
    // large monitors — leaving the room image and character the only things that
    // don't magnify. Normalising here lets interiors zoom WITH the browser, like
    // tiled rooms do. See useBrowserZoom / docs/ARCHITECTURE_GOTCHAS.md.
    const fitWidth = viewportSize.width * browserZoom;
    const fitHeight = roomViewport.height * browserZoom;

    // Scale so the ROOM ARTWORK covers the viewport, measured from the artwork
    // itself rather than the map's declared `referenceViewport` (issue #26).
    // The reference is an authoring hint and drifts from the real artwork —
    // Mum's Kitchen is 960x540 at scale 1.3 = 1248x702 against a declared
    // 1280x720 — and every bit of that 2.6% drift showed up on screen as the
    // game's background colour around the room, at every window size.
    // The `referenceViewport` path below survives only for a background-image
    // room with no centred artwork to measure; no current map is one.
    const artwork = getRoomArtworkSize(currentMap);
    const refViewport = currentMap.referenceViewport ?? DEFAULT_REFERENCE_VIEWPORT;
    const rawScale = artwork
      ? getRoomCoverScale(artwork.width, artwork.height, fitWidth, fitHeight)
      : calculateViewportScale(
          fitWidth,
          fitHeight,
          refViewport.width,
          refViewport.height,
          0.5, // minScale (absolute floor)
          2.5, // maxScale - allow larger scaling for big monitors
          'cover'
        );

    // Only scale UP on larger viewports, never scale down, so small screens
    // still see the room at its authored size (cropped, and panned to follow the
    // player). Deliberately no upper clamp: capping the scale would reopen #26
    // as a visible gap on a large monitor.
    return Math.max(1.0, rawScale);
  }, [currentMap, viewportSize, roomViewport, browserZoom]);

  // Pinch-to-zoom (touch) and mouse wheel zoom (desktop)
  // The mobile interior pilot shares the world transform and has its own preference.
  // Disable zoom when UI overlays are open so scroll/pinch works in menus
  const [showEmoteWheel, setShowEmoteWheel] = useState(false);
  const [isComposingChat, setIsComposingChat] = useState(false);
  const isAnyOverlayOpen = !!activeNPC || isAnyUIOpen();
  const isMobileCommunicationOpen = isTouchDevice && (isComposingChat || showEmoteWheel);
  const needsLandscape =
    isTouchDevice && viewportSize.width < 768 && viewportSize.height > viewportSize.width;

  // The saved room can render before map registration finishes on mobile startup.
  // Derive this from the loaded map so its policy updates when artwork becomes available.
  const isBackgroundImageRoom = currentMap?.renderMode === 'background-image';
  // A very short touch screen may zoom out past 50% so it still shows ~12 tiles
  // top to bottom (568x260 on a small iPhone in Chrome showed eight, half under the controls).
  const worldMinZoom = getWorldMinZoom(isTouchDevice, viewportSize.height, DEFAULT_MIN_ZOOM);
  // Coverage is measured after base fitting, before user zoom is applied.
  const coverZoom = useMemo(() => {
    if (isBackgroundImageRoom) {
      const artwork = getRoomArtworkSize(currentMap);
      return artwork
        ? (interiorFraming.fitWholeHeight ? getRoomHeightFitZoom : getRoomCoverScale)(
            artwork.width * viewportScale,
            artwork.height * viewportScale,
            viewportSize.width,
            roomViewport.height
          )
        : 1;
    }
    const map = mapManager.getMap(currentMapId);
    if (!map) return 1;
    return getCoverZoom(
      map.width * TILE_SIZE,
      map.height * TILE_SIZE,
      viewportSize.width,
      viewportSize.height,
      worldMinZoom
    );
  }, [
    isBackgroundImageRoom,
    currentMapId,
    currentMap,
    viewportSize,
    roomViewport,
    viewportScale,
    interiorFraming.fitWholeHeight,
    worldMinZoom,
  ]);
  // Toast notifications for user feedback
  const { messages: toastMessages, showToast, dismissToast } = useToast();

  const keysPressed = useRef<Record<string, boolean>>({}).current;
  const animationFrameId = useRef<number | null>(null);
  const lastFrameTime = useRef<number>(Date.now()); // For delta time calculation
  const lastChainCheckTime = useRef<number>(0); // Throttle for event chain proximity checks
  const lastSeasonalEventCheckTime = useRef<number>(0); // Throttle for seasonal decoration checks
  const lastWorldCheckTime = useRef<number>(0); // Throttle for season/fairy bookkeeping
  // Cached standing-tile tests (lava lake, resting furniture) — see the game loop
  const standingTileRef = useRef({
    tileX: NaN,
    tileY: NaN,
    mapId: '',
    checkedAt: 0,
    isOnLavaLake: false,
    restingEffect: null as RestEffect | null,
  });
  const lastTransitionTime = useRef<number>(0);
  const fairyFormTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]); // Timers for fairy form warnings/expiry

  // Canvas ref for PixiJS (passed to usePixiRenderer)
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const npcsRef = useRef<NPC[]>([]); // Ref for NPC collision detection

  // Get movement mode for collision detection (floating/flying potions)
  const movementMode = gameState.getMovementMode();

  // Setup collision detection (with NPC collision support and movement mode)
  const { checkCollision: checkWorldCollision } = useCollisionDetection(npcsRef, movementMode);
  const constrainShopFloor =
    isMobileInteriorCamera && currentMapId === 'shop' && movementMode !== 'flying';
  const checkCollision = useCallback(
    (position: Position) =>
      (constrainShopFloor && isOutsideMobileShopFloor(position)) || checkWorldCollision(position),
    [constrainShopFloor, checkWorldCollision]
  );

  // Reuse the overlay flag for path cancellation, etc. The title screen counts as
  // an overlay: the world is live and rendering underneath it the whole time it's
  // up (that's the point — it loads in the background), so without this a stray
  // click-to-move path or keypress would drive the player around behind the splash.
  const [loadedMapId, setLoadedMapId] = useState<string | null>(null);
  const changingMap = USE_PIXI_RENDERER && loadedMapId !== null && loadedMapId !== currentMapId;
  const isUIActive =
    isAnyOverlayOpen ||
    showSplashScreen ||
    needsLandscape ||
    isMobileCommunicationOpen ||
    changingMap;
  useEffect(() => {
    const release = () => {
      for (const key of Object.keys(keysPressed)) keysPressed[key] = false;
    };
    if (isUIActive) release();
    window.addEventListener('blur', release);
    window.addEventListener('orientationchange', release);
    document.addEventListener('visibilitychange', release);
    return () => {
      release();
      window.removeEventListener('blur', release);
      window.removeEventListener('orientationchange', release);
      document.removeEventListener('visibilitychange', release);
    };
  }, [isUIActive, keysPressed]);

  // Movement controller - owns player position, direction, animation, pathfinding
  const {
    playerPos,
    direction,
    animationFrame,
    playerScale,
    playerSizeTier,
    isFairyForm,
    clickToMoveDestination,
    clickToMoveTargetNPC,
    playerPosRef,
    directionRef,
    animationFrameRef,
    isMovingRef,
    updateMovement,
    setDestination: setClickToMoveDestination,
    cancelPath: cancelClickToMove,
    setPlayerPos,
    setPlayerScale,
    setPlayerSizeTier,
    setFairyForm,
    teleportPlayer,
  } = useMovementController({
    currentMapId,
    checkCollision,
    keysPressed,
    npcsRef,
    isUIActive,
    isCutscenePlaying,
    activeNPC,
    // React draws the player itself in these two cases, so it needs the
    // position every frame. Everywhere else PixiJS reads the refs and React
    // gets a ~10 Hz snapshot (see useMovementController).
    snapshotEveryFrame: !USE_PIXI_RENDERER || currentMap?.useDOMPlayer === true,
  });

  // Revalidate a mobile save/entry after maps and NPCs have loaded. A clear
  // terrain tile can still be occupied by Fox or another moving NPC.
  useEffect(() => {
    if (!isTouchDevice || !isMapInitialized || !currentMap || movementMode === 'flying') return;
    const safe = mapManager.findUnoccupiedPosition(
      currentMap.id,
      playerPosRef.current,
      (pos) => currentMap.id !== 'shop' || !isOutsideMobileShopFloor(pos)
    );
    if (safe && (safe.x !== playerPosRef.current.x || safe.y !== playerPosRef.current.y)) {
      teleportPlayer(safe);
      gameState.updatePlayerLocation(currentMap.id, safe, gameState.getPlayerLocation().seed);
    }
  }, [isTouchDevice, isMapInitialized, currentMap, movementMode, teleportPlayer, playerPosRef]);

  // ── Multiplayer presence ──────────────────────────────────────────────────
  // Refs so the game-loop publisher below reads live values without being
  // rebuilt (and re-subscribed) on every step the player takes.
  const presenceStateRef = useRef({ playerSizeTier, isFairyForm });
  presenceStateRef.current = { playerSizeTier, isFairyForm };

  const getLocalPresence = useCallback(() => {
    const live = presenceStateRef.current;
    return {
      ...getLocalAppearance(gameState.getSelectedCharacter()),
      position: playerPosRef.current,
      direction: directionRef.current,
      sizeTier: live.playerSizeTier,
      fairyForm: live.isFairyForm,
      emote: null,
    };
  }, [playerPosRef, directionRef]);

  const { remotePlayerCount, remotePlayerNames, tickMultiplayer, sendEmote } =
    useMultiplayerController({ currentMapId, getLocalPresence });

  // ── Player chat ───────────────────────────────────────────────────────────
  const { isChatActive, sendMessage } = useChatController({
    currentMapId,
    playerName: gameState.getSelectedCharacter()?.name ?? 'Traveller',
    // Chat is proximity-based: read where we are standing at the moment a
    // message lands, from the ref rather than React state.
    getLocalPosition: () => playerPosRef.current,
  });

  // Furniture, wreaths and anything else put down in a shared map, visible to
  // everyone there. Nothing else needs wiring: GameState merges the shared items
  // into getPlacedItems(), which the renderer and interactions already use.
  useSharedPlacedItemsController({ currentMapId });

  // Gifts arriving from another player. Receive-only: the send path lives in
  // GiftModal's player mode, opened from the right-click menu below.
  useGiftsController({ onShowToast: showToast });

  // What the NPCs are saying, shared: a snippet floats above the NPC for anyone
  // standing near enough, so a conversation is something the other player can
  // notice and wander over to rather than watching you stand still.
  useNpcSpeechController({
    currentMapId,
    getLocalPosition: () => playerPosRef.current,
  });

  // Somebody else's fight, watchable. Now that procedural caves are shared, the
  // goblin in front of you is genuinely the same goblin your friend is fighting
  // — so the fight is published as it runs, and beating it opens the passage
  // for everyone standing there.
  const { spectatedBattle, cheer } = useBattleController({
    currentMapId,
    playerName: gameState.getSelectedCharacter()?.name ?? 'Traveller',
  });

  /** Chat, gifts and cheers need a login; a guest is told so instead. */
  const joinIn = useCallback(
    (action: () => void) => {
      if (isLookingOnly(getAuthService())) showToast(howToJoinIn(getAuthService()), 'info');
      else action();
    },
    [showToast]
  );
  const startComposingChat = useCallback(() => joinIn(() => setIsComposingChat(true)), [joinIn]);
  const stopComposingChat = useCallback(() => setIsComposingChat(false), []);
  const handleSendChat = useCallback(
    (text: string) => {
      return sendMessage(text);
    },
    [sendMessage]
  );

  // Stable identity: useKeyboardControls captures its handler once at mount.
  const toggleEmoteWheel = useCallback(() => setShowEmoteWheel((open) => !open), []);

  // Stable handlers for the memoised Bookshelf and GameUIControls (§5 M10).
  const bookshelfActions = useMemo(
    () => ({
      close: () => closeUI('bookshelf'),
      openRecipeBook: () => {
        closeUI('bookshelf');
        openUI('recipeBook');
      },
      openMagicBook: () => {
        closeUI('bookshelf');
        openUI('magicBook');
      },
      openJournal: () => {
        closeUI('bookshelf');
        openUI('journal');
      },
      openPhotoAlbum: () => {
        closeUI('bookshelf');
        openUI('photoAlbum');
      },
    }),
    [closeUI, openUI]
  );
  const uiControlActions = useMemo(
    () => ({
      openBooks: () => openUI('bookshelf'),
      toggleHelpBrowser: () => {
        setHelpInitialTab(isTouchDevice ? 'settings' : 'getting-started');
        toggleUI('helpBrowser');
      },
      openAccount: () => {
        setHelpInitialTab('account');
        openUI('helpBrowser');
      },
      toggleCollisionBoxes: () => setShowCollisionBoxes((visible) => !visible),
      toggleInventory: () => toggleUI('inventory'),
    }),
    [openUI, toggleUI, isTouchDevice]
  );

  /**
   * Right-clicking (or long-pressing) yourself opens the emote picker — the mouse
   * equivalent of the touch controls' 👋 button, and more discoverable than knowing to
   * press T.
   *
   * Returns true when it handled the gesture, so the dispatcher below knows whether to
   * fall through to the world context menu. Yourself wins: you are standing on a tile
   * that usually has its own interactions, and "emote" is what a click on your own
   * character means.
   */
  const handleSelfContextClick = useCallback(
    (clickInfo: MouseClickInfo): boolean => {
      const player = playerPosRef.current;
      const distance = Math.hypot(clickInfo.worldPos.x - player.x, clickInfo.worldPos.y - player.y);
      if (distance > MULTIPLAYER.SELF_CLICK_RADIUS_TILES) return false;
      toggleEmoteWheel();
      return true;
    },
    [playerPosRef, toggleEmoteWheel]
  );
  const closeEmoteWheel = useCallback(() => setShowEmoteWheel(false), []);

  // Fairy form fading state — true in the last 30s to trigger sprite flicker
  const [isFairyFormFading, setIsFairyFormFading] = useState(false);

  // VFX system for magic effects (must be after movement controller for playerPos)
  const { activeEffects: activeVFX, triggerVFX, removeEffect: removeVFX } = useVFX(playerPos);

  // Interaction controller - owns radial menu, farm animations, canvas click handling
  const {
    radialMenuVisible,
    radialMenuPosition,
    radialMenuOptions,
    radialMenuOpenedByTouch,
    nearbyNpcId,
    openNearbyNpcMenu,
    setRadialMenuVisible,
    farmActionAnimation,
    farmActionKey,
    showSplashEffect,
    splashKey,
    handleCanvasClick,
    handleContextClick: handleWorldContextClick,
    handleFarmActionAnimation,
    handleAnimationComplete,
    hideSplashEffect,
  } = useInteractionController({
    playerPos,
    playerPosRef,
    currentMapId,
    selectedItemSlot,
    inventoryItems,
    uiState: {
      ui,
      openUI,
      closeUI,
      toggleUI,
      closeAllUI,
      isAnyUIOpen: () => false,
      isAnyBookOpen,
    },
    isCutscenePlaying,
    activeNPC,
    setActiveNPC,
    npcsRef,
    onMapTransition: (mapId, pos) => handleMapTransition(mapId, pos),
    onShowToast: showToast,
    onSelectItemSlot: setSelectedItemSlot,
    // Social actions offered when right-clicking another player.
    onEmote: sendEmote,
    onOpenEmoteWheel: toggleEmoteWheel,
    onStartChat: startComposingChat,
    onGiftPlayer: (uid, name) =>
      openUI('giftModal', { giftTargetPlayerUid: uid, giftTargetPlayerName: name }),
    triggerVFX,
    setDestination: setClickToMoveDestination,
    onFarmUpdate: () => {}, // EventBus handles this now
  });

  /**
   * Right-click, or long-press on touch — one gesture, two meanings by target.
   *
   * On yourself it is the emote picker; anywhere else it asks the world "what can I do
   * here?" and shows every answer without committing to any of them. That second half is
   * the counterweight to left-click, which both walks the player and fires a lone
   * interaction outright, and so can never be used to simply look.
   */
  const handleContextClick = useCallback(
    (clickInfo: MouseClickInfo) => {
      if (handleSelfContextClick(clickInfo)) return;
      handleWorldContextClick(clickInfo);
    },
    [handleSelfContextClick, handleWorldContextClick]
  );

  // Ambient VFX effects (lightning during storms, water sparkles, etc.)
  useAmbientVFX({
    triggerVFX,
    playerPos,
    currentMapId,
    enabled: isMapInitialized && !activeNPC && !isCutscenePlaying,
  });

  // Mr Fox's Picnic quest — auto-trigger dialogue when near Mr Fox in spring/summer with Periwinkle
  useProximityQuestTriggers({
    playerPosition: playerPos,
    currentMapId,
    activeNPC,
    isCutscenePlaying,
    setActiveNPC,
  });

  // Event chain UI - manages FIFO popup queue and proximity checking for tile-triggered chains
  const { activeChainPopup, checkChainProximity, handleChainChoice, dismissChainPopup } =
    useEventChainUI({
      blocked: isUIActive || isLoadingCutscene || isCutscenePlaying || !isMapInitialized,
    });

  // Use character sprites hook for loading and managing player sprites
  // Passes isFairyForm to use fairy transformation sprites when active
  useReportView({
    playerPosRef,
    currentMapId,
    heldItemId: selectedItemSlot !== null ? (inventoryItems[selectedItemSlot]?.id ?? null) : null,
    activeNPC,
    ui,
    playerNotInPicture: !USE_PIXI_RENDERER || currentMap?.useDOMPlayer === true,
  });

  const playerSprites = useCharacterSprites(
    characterVersion,
    gameState.getSelectedCharacter(),
    isFairyForm
  );

  // Player sprite info from React's snapshot of the animation state. PixiJS
  // resolves its own per frame from the refs; this copy is for the DOM player
  // (house2 / non-Pixi, which get a per-frame snapshot) and for the body
  // height below, which is the same for every walk frame.
  const selectedCharacterId = gameState.getSelectedCharacter()?.characterId ?? 'character1';
  const { playerSpriteUrl, spriteScale, shouldFlip } = getPlayerSpriteInfo(
    playerSprites,
    direction,
    animationFrame,
    isFairyForm,
    selectedCharacterId
  );

  const playerBodyHeight =
    PLAYER_SIZE *
    spriteScale *
    (currentMap?.characterScale ?? 1) *
    playerScale *
    TILE_SIZE *
    viewportScale *
    (getRoomArtworkSize(currentMap)?.layerScale ?? 1) *
    getPlayerBodyFraction(playerSpriteUrl);
  const zoomLimits = useMemo(
    () =>
      getZoomLimitsForRoom(
        isBackgroundImageRoom,
        isAnyOverlayOpen || needsLandscape || showSplashScreen || isMobileCommunicationOpen,
        coverZoom,
        isMobileInteriorCamera,
        worldMinZoom
      ),
    [
      isBackgroundImageRoom,
      isAnyOverlayOpen,
      needsLandscape,
      showSplashScreen,
      isMobileCommunicationOpen,
      coverZoom,
      isMobileInteriorCamera,
      worldMinZoom,
    ]
  );
  // Menus retain native browser magnification.
  useBrowserZoomLock(
    !isAnyOverlayOpen && !showSplashScreen && !needsLandscape && !isMobileCommunicationOpen
  );
  const maxCameraZoom = isMobileInteriorCamera
    ? Math.max(
        zoomLimits.minZoom,
        Math.min(
          zoomLimits.maxZoom,
          (roomViewport.height - interiorFraming.anchorInset - 24) / playerBodyHeight
        )
      )
    : zoomLimits.maxZoom;
  const { zoom, setZoomLevel } = usePinchZoom({
    minZoom: zoomLimits.minZoom,
    maxZoom: maxCameraZoom,
    enabled: zoomLimits.enabled,
    preferenceKey: isMobileInteriorCamera ? 'interior' : 'world',
    defaultZoom: isTouchDevice ? (isMobileInteriorCamera ? zoomLimits.minZoom : worldMinZoom) : 1,
  });

  const handleCharacterCreated = (character: CharacterCustomization) => {
    gameState.selectCharacter(character);
    closeUI('characterCreator');
    setCharacterVersion((prev) => prev + 1); // Trigger sprite regeneration
    debugLog('App', 'Character created:', character);
  };

  /**
   * Wear / take off a clothing item (right-click menu). Reuses the character-
   * creation path — selectCharacter + version bump — so sprites, portrait and
   * presence all update the same way they do after the creator.
   */
  const handleWearOutfit = (item: InventoryItem) => {
    const def = getItem(item.id);
    const outfitId = def?.outfitId;
    const character = gameState.getSelectedCharacter();
    if (!def || !outfitId || !character) return;
    const takingOff = character.outfit === outfitId;
    gameState.selectCharacter({
      ...character,
      outfit: takingOff ? DEFAULT_OUTFIT : outfitId,
    });
    setCharacterVersion((prev) => prev + 1); // Trigger sprite regeneration
    showToast(
      takingOff
        ? 'You changed back into your everyday clothes.'
        : `You put on the ${def.displayName.toLowerCase()}.`,
      'success'
    );
  };

  // Test hook: the headless harness (scripts/perf-test.js) and the console
  // teleport through the real transition path. Calling mapManager.loadMap()
  // directly changes the manager but not React's map state, so the scene keeps
  // drawing the previous map — which went unnoticed while the scene was being
  // rebuilt on every frame anyway. Re-bound every commit (no deps) so it never
  // captures a stale handler.
  useEffect(() => {
    window.debugTeleport = (mapId: string, spawn?: Position) => {
      const map = mapManager.getMap(mapId);
      if (!map) throw new Error(`debugTeleport: unknown map '${mapId}'`);
      handleMapTransition(mapId, spawn ?? map.spawnPoint);
    };
    return () => {
      delete window.debugTeleport;
    };
  });

  // Map transition handler
  const handleMapTransition = (mapId: string, spawnPos: Position) => {
    // Read via the ref, not the closed-over `currentMapId` state, since some callers
    // (e.g. the stamina-exhaustion teleportHome callback) capture this function once at
    // mount — the state value would stay frozen at whatever map was current at mount.
    const oldMapId = currentMapIdRef.current;
    // Route through transitionToMap (the same validated entry point door-based
    // transitions use) so hardcoded destinations — cutscenes, the stamina-exhaustion
    // teleport-home, "sent to bed" — get wall/bounds validation and a safe-spawn
    // fallback too. A stale or mistyped coordinate here must never drop the player
    // inside a solid tile with no way to recover.
    const transition = transitionToMap(mapId, spawnPos);
    const map = transition.map;
    const spawn = isTouchDevice
      ? (mapManager.findUnoccupiedPosition(
          map.id,
          transition.spawn,
          (pos) => map.id !== 'shop' || !isOutsideMobileShopFloor(pos)
        ) ?? transition.spawn)
      : transition.spawn;
    setCurrentMapId(map.id);
    teleportPlayer(spawn);
    lastTransitionTime.current = Date.now();

    // Persist so a hard refresh reloads here. The door-tile input hooks
    // (useKeyboardControls/useTouchControls/useInteractionController) already
    // call gameState.updatePlayerLocation() themselves after a real transition;
    // handleMapTransition is the equivalent entry point for every *hardcoded*
    // destination (cutscenes, the exhaustion teleport-home, mini-game rewards),
    // so without this a reload lands wherever the player last walked through an
    // actual door tile, not wherever a script last sent them.
    const seedMatch = map.id.match(/_([\d]+)$/);
    const seed = seedMatch ? parseInt(seedMatch[1]) : undefined;
    gameState.updatePlayerLocation(map.id, spawn, seed);

    // End Yule celebration when leaving the village mid-timer. Note transitionToMap()
    // above already moved npcManager's currentMapId to the destination (MapManager.loadMap
    // updates it as soon as the map loads) — forceEnd() cleans up village NPCs by explicit
    // map id (YULE_MAP_ID), not currentMapId, so this doesn't need to run before that call.
    if (map.id !== 'village' && yuleCelebrationManager.isActive()) {
      yuleCelebrationManager.forceEnd();
    }

    // Update NPC manager's current map
    npcManager.setCurrentMap(map.id);

    // Reset fairy attraction manager when changing maps
    fairyAttractionManager.reset();

    // Camera zoom is clamped to the new room while retaining the player’s preferred view.

    // Play Mr. Fox greeting when entering the village grocery shop — only that one.
    // (`includes('shop')` also caught Mushra's shop and the magic shop, `shop_<seed>`.)
    if (map.id === 'shop') {
      setTimeout(() => audioManager.playSfx('sfx_mr_fox'), 800);
    }

    // Shared farm sync: start/stop when entering/leaving shared maps
    const wasShared = SHARED_FARM_MAP_IDS.has(oldMapId);
    const isShared = SHARED_FARM_MAP_IDS.has(map.id);
    if (isShared && !wasShared) {
      farmManager.startSharedSync();
    } else if (wasShared && !isShared) {
      farmManager.stopSharedSync();
    }
    // NPC garden: reconcile the public patches whenever the player is on one
    // (plants what the gardeners should have sown — see utils/NpcGardenManager.ts).
    npcGardenManager.setActiveMap(map.id);
    return spawn;
  };

  const closeTravelStops = useCallback(() => closeUI('travelStops'), [closeUI]);
  const { by: travelBy, travelTo } = useTravelStops({
    currentMapId,
    onOpen: useCallback(() => openUI('travelStops'), [openUI]),
    onClose: closeTravelStops,
    onMapTransition: handleMapTransition,
    onShowToast: showToast,
  });

  useLavaLevels({
    currentMapId,
    onEnterStage: useCallback(
      () =>
        openUI('miniGame', {
          activeMiniGameId: 'lava-leap',
          miniGameTriggerData: { triggerType: 'direct' },
        }),
      [openUI]
    ),
    onShowToast: showToast,
  });

  // Farm update handler - no-op since EventBus handles this now
  const handleFarmUpdate = useCallback(() => {
    // Events are now emitted by FarmManager via EventBus
  }, []);

  // Cutscene completion handler
  const handleCutsceneComplete = (action: {
    action: string;
    cutsceneId?: string;
    mapId?: string;
    position?: { x: number; y: number };
  }) => {
    // Resolve the real completion action — if the subscriber fell back to { action: 'return' }
    // (because endCutscene() clears currentCutscene before notifying), look up the cutscene
    // definition to find what it actually wanted to do.
    let resolvedAction = action;
    if (action.action === 'return' && action.cutsceneId) {
      const cutscene = getCutsceneById(action.cutsceneId);
      if (cutscene && cutscene.onComplete.action !== 'return') {
        resolvedAction = {
          ...(cutscene.onComplete as typeof action),
          cutsceneId: action.cutsceneId,
        };
      }
    }

    if (resolvedAction.action === 'transition' && resolvedAction.mapId && resolvedAction.position) {
      handleMapTransition(resolvedAction.mapId, resolvedAction.position);
    }

    // Handle fairy queen cutscene completions
    if (action.cutsceneId === 'fairy_oak_midnight') {
      // First meeting with Queen Celestia — advance fairy_queen quest
      onFairyQueenFirstMeeting();
    } else if (action.cutsceneId === 'fairy_oak_midnight_return') {
      // Return visit — grant fairy form potion
      grantFairyFormPotion();
    } else if (action.cutsceneId === 'build_snowman') {
      // Place the new snowman at a random free village tile and bring the
      // player there — the destination is computed at runtime, so this
      // can't be expressed as a static onComplete.transition position.
      const pos = snowmanManager.placeRandom('village');
      if (pos) handleMapTransition('village', pos);
    }

    // Wizard Trials: these two cutscenes precede a mini-game rather than a map
    // transition (their onComplete is 'none') — launch the mini-game directly here,
    // the same way mapLocationProvider would have without the cutscene in between.
    if (action.cutsceneId === 'wizard_trials_wits_intro') {
      miniGameManager.consumeStartRequirements('sliding-crate-puzzle');
      openUI('miniGame', {
        activeMiniGameId: 'sliding-crate-puzzle',
        miniGameTriggerData: {
          triggerType: 'mapLocation',
          position: { x: 12, y: 7 },
          extra: { mapId: 'wizard_trials', x: 12, y: 7 },
        },
      });
    } else if (action.cutsceneId === 'wizard_trials_agility_intro') {
      miniGameManager.consumeStartRequirements('test-of-agility');
      openUI('miniGame', {
        activeMiniGameId: 'test-of-agility',
        miniGameTriggerData: {
          triggerType: 'mapLocation',
          position: { x: 7, y: 4 },
          extra: { mapId: 'strength_trial', x: 7, y: 4 },
        },
      });
    } else if (action.cutsceneId === 'wizard_trials_apprentice_pass') {
      // The time bubble containing the trapped Mordecai emerges in the antechamber
      // the moment the player passes the trials — this runs after handleMapTransition
      // above has already moved the player back into wizard_trials.
      spawnWizardTrialsMordecaiIfAbsent();
    }

    setIsCutscenePlaying(false);
  };

  // Loading-screen cutscene completion handler (no quest logic, just end loading mode)
  const handleLoadingCutsceneComplete = useCallback(
    (_action: {
      action: string;
      cutsceneId?: string;
      mapId?: string;
      position?: { x: number; y: number };
    }) => {
      debugLog('App', 'Loading cutscene animation finished');
      loadingCutsceneDoneRef.current = true;
      setIsCutscenePlaying(false);

      // Record the completion ourselves. The cutscene subscriber below is the
      // usual route from CutsceneManager into gameState, but it early-returns
      // for the entire loading phase — which is exactly when this cutscene
      // runs, whether it played out or was skipped with Escape.
      if (_action.cutsceneId) {
        gameState.markCutsceneCompleted(_action.cutsceneId);
      }
      // isLoadingCutscene stays true until PixiJS is also ready — checked in effect below
    },
    []
  );

  // Title screen "Play" or "Continue" — the point where the game actually begins.
  //
  // This is where the season cutscene starts, not the mount effect below: the
  // splash is what covers loading now, so a cutscene started on mount would
  // play to an empty room behind it and mark itself completed without anyone
  // seeing it. Started here, it plays as the curtain between the title screen
  // and the world (and is skippable with Escape, as ever).
  //
  // Whatever is still loading keeps loading underneath it, exactly as when the
  // cutscene was the loading screen. If none is due this session, nothing
  // starts and the effect further down enters the world as soon as it's ready.
  const handlePlay = useCallback(() => {
    setShowSplashScreen(false);

    markTitleExit(gameState.hasSelectedCharacter() ? 'continue' : 'new', autoResume);
    startPlayTracking();

    // Continue goes straight back in, except the first time in each new season (#205).
    const playerLocation = gameState.getPlayerLocation();
    const startedId = cutsceneManager.startSeasonCutsceneIfDue({
      mapId: playerLocation.mapId,
      position: playerLocation.position,
    });

    if (!startedId) {
      loadingCutsceneDoneRef.current = true;
      return;
    }

    debugLog('App', `Season cutscene started: ${startedId}`);
    loadingCutsceneDoneRef.current = false;
    setIsCutscenePlaying(true);

    // Persist "this season's cutscene has run" NOW, at the start, not when it
    // ends. The subscriber that normally mirrors CutsceneManager state into
    // gameState deliberately sits out the whole loading phase (see below), so
    // nothing else writes this — and recording it up front also means closing
    // the tab midway through doesn't hand the player the same cutscene again on
    // their next visit.
    const lastSeason = cutsceneManager.getState().lastSeasonTriggered;
    if (lastSeason) {
      gameState.setLastSeasonTriggered(lastSeason);
    }
  }, [autoResume]);

  // Subscribe to cutscene state changes (registration moved to init effect)
  useEffect(() => {
    const unsubscribe = cutsceneManager.subscribe((state) => {
      // Don't let gameplay cutscene subscriber interfere with loading cutscene
      if (isLoadingCutscene) return;

      setIsCutscenePlaying(state.isPlaying);

      // Close all UI overlays and dismiss dialogue when cutscene starts
      if (state.isPlaying) {
        closeAllUI();
        setActiveNPC(null);
        setRadialMenuVisible(false);
      }

      // Sync completed cutscenes to game state
      if (state.completedCutscenes.length > 0) {
        state.completedCutscenes.forEach((id) => {
          gameState.markCutsceneCompleted(id);
        });
      }

      // Sync last season triggered to game state
      if (state.lastSeasonTriggered) {
        gameState.setLastSeasonTriggered(state.lastSeasonTriggered);
      }
    });

    return unsubscribe;
  }, [isLoadingCutscene, closeAllUI, setRadialMenuVisible]);

  // Subscribe to EventBus for inventory updates (only triggers when inventory actually changes)
  useEffect(() => {
    return eventBus.on(GameEvent.INVENTORY_CHANGED, () => {
      setInventoryItems(convertInventoryToUI());
      setPhotoCount(inventoryManager.getPhotos().length);
    });
  }, []);

  // Subscribe to friendship tier rewards — show toast when NPC gives items
  useEffect(() => {
    return eventBus.on(GameEvent.FRIENDSHIP_REWARD, (payload) => {
      const itemNames = payload.items.map((i) => i.displayName).join(', ');
      showToast(`${payload.npcName} gave you: ${itemNames}!`, 'success');
    });
  }, [showToast]);

  // Shared farm: another player got to a ripe crop first, so the optimistic
  // grant was rolled back. Say so, or the item silently vanishing looks like a bug.
  useEffect(() => {
    return eventBus.on(GameEvent.FARM_HARVEST_CONTESTED, (payload) => {
      showToast(`Someone else picked those ${payload.cropDisplayName} first!`, 'info');
    });
  }, [showToast]);

  // Another player joined or left this map
  useEffect(() => {
    const unsubJoined = eventBus.on(GameEvent.REMOTE_PLAYER_JOINED, (payload) => {
      showToast(`${payload.name} is here`, 'info');
    });
    const unsubLeft = eventBus.on(GameEvent.REMOTE_PLAYER_LEFT, (payload) => {
      showToast(`${payload.name} wandered off`, 'info');
    });
    return () => {
      unsubJoined();
      unsubLeft();
    };
  }, [showToast]);

  // Yule celebration EventBus subscriptions
  useEffect(() => {
    const unsubStart = eventBus.on(GameEvent.YULE_CELEBRATION_STARTED, (payload) => {
      setIsYuleCelebrationActive(true);
      setYuleNpcWishes(payload.npcWishes);
      setYuleGiftsReceived(new Set(payload.claimedNpcIds));
      showToast(YULE_MUM_GREETING, 'success');
      audioManager.playMusic('music_yule_celebration', { fadeIn: 2000, crossfade: true });
    });
    const unsubClaimsSynced = eventBus.on(GameEvent.YULE_CLAIMS_SYNCED, (payload) => {
      setYuleGiftsReceived(new Set(payload.claimedNpcIds));
    });
    const unsubEnd = eventBus.on(GameEvent.YULE_CELEBRATION_ENDED, () => {
      setIsYuleCelebrationActive(false);
      setYuleNpcWishes({});
      setYuleGiftsReceived(new Set());
      showToast('A very merry Yule to everyone!', 'success');
      audioManager.stopMusic(2000);
    });
    const unsubGift = eventBus.on(GameEvent.YULE_GIFT_GIVEN, (payload) => {
      setYuleGiftsReceived((prev) => new Set([...prev, payload.npcId]));
      // Dialogue shown via DialogueBox (yule_gift_reaction → yule_gift_reciprocation)
    });
    const unsubBlackout = eventBus.on(GameEvent.YULE_BLACKOUT, (payload) => {
      if (payload.phase === 'fade_in') {
        setIsYuleBlackout(true);
        // Small tick to allow element to mount before starting CSS transition
        setTimeout(() => setYuleBlackoutOpacity(1), 30);
      } else {
        setYuleBlackoutOpacity(0);
        // Remove overlay after fade-out transition completes
        setTimeout(() => setIsYuleBlackout(false), 1100);
      }
    });
    return () => {
      unsubStart();
      unsubEnd();
      unsubGift();
      unsubBlackout();
      unsubClaimsSynced();
    };
  }, [showToast]);

  // Dispose Yule timer on unmount
  useEffect(() => () => yuleCelebrationManager.dispose(), []);

  // Dispose Harvest Feast's contribution subscription on unmount
  useEffect(() => () => harvestFeastManager.dispose(), []);

  // Subscribe to magic level-up — direct player to see the witch
  useEffect(() => {
    return eventBus.on(GameEvent.MAGIC_LEVEL_UP, (payload) => {
      if (payload.newLevel === 'journeyman') {
        showToast("You've mastered all novice potions! Go see Juniper!", 'success');
      } else if (payload.newLevel === 'master') {
        showToast("You've mastered all journeyman potions! Go see Juniper!", 'success');
      }
    });
  }, [showToast]);

  // Subscribe to cooking course completion — Mum congratulates the player
  useEffect(() => {
    return eventBus.on(GameEvent.COOKING_COURSE_COMPLETE, () => {
      showToast("You've learned all the basics of cooking! Well done, love!", 'success');
    });
  }, [showToast]);

  // Weather visibility, ambient audio, forest birds, ambient music, time polling,
  // item decay, and movement effect expiration are now handled by EnvironmentController

  // Initialize stamina manager (stamina state now managed via gameState + EventBus)
  useEffect(() => {
    staminaManager.initialise({
      showToast,
      teleportHome: () => {
        // Fainting mid-trial means starting the Wizard Trials over from scratch
        resetWizardTrialsStrengthIfActive();
        const spawnPoint = mapManager.getMap('mums_kitchen')?.spawnPoint ?? { x: 8, y: 6 };
        // Try to play the exhaustion cutscene first; it transitions to mums_kitchen on completion
        const cutsceneStarted = cutsceneManager.startCutscene('exhaustion');
        if (!cutsceneStarted) {
          // Fallback: cutscene unavailable (cooldown, already playing) — teleport directly
          handleMapTransition('mums_kitchen', spawnPoint);
        }
        return cutsceneStarted;
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- handleMapTransition is a plain function read through currentMapIdRef precisely so it can be captured once here; re-initialising the stamina manager per render would reset its state
  }, [showToast]);

  // Track hostile NPC that initiated combat (for post-combat cleanup)
  const combatNpcIdRef = useRef<string | null>(null);

  /**
   * A friend beat the goblin. Apply it here too.
   *
   * This is what "fighting on behalf of" actually means: the enemy is the same
   * enemy for both of us, so it falls for both of us, and the passage it was
   * guarding opens on the tile *they* chose rather than one we picked ourselves.
   * Gold and drops stay with the player who did the fighting.
   *
   * Never fires while our own combat screen is open for the same enemy —
   * useBattleController holds it back until that screen closes (whatever the
   * outcome), so this only ever has to be idempotent, not defensive: if we won
   * too, the entrance is already open and the goblin already gone.
   */
  useEffect(() => {
    return eventBus.on(GameEvent.BATTLE_WON_NEARBY, (payload) => {
      const mapId = mapManager.getCurrentMapId();
      const opened = !!(payload.entrance && mapId && openLavaEntranceAt(mapId, payload.entrance));

      const stillHere = npcManager.getNPCById(payload.npcId) !== null;
      if (stillHere) npcManager.removeDynamicNPC(payload.npcId);
      recordBeaten(payload.npcId, mapId);

      if (opened) {
        showToast(
          `${payload.name} beat the ${payload.enemyName} — a passage to the lava caverns has opened!`,
          'success'
        );
      } else if (stillHere) {
        showToast(`${payload.name} beat the ${payload.enemyName}!`, 'success');
      }
    });
  }, [showToast]);

  // Subscribe to hostile NPC combat initiation
  useEffect(() => {
    return eventBus.on(GameEvent.COMBAT_INITIATED, (payload) => {
      combatNpcIdRef.current = payload.npcId;
      openUI('miniGame', {
        activeMiniGameId: payload.miniGameId,
        miniGameTriggerData: {
          triggerType: 'npc' as const,
          npcId: payload.npcId,
          extra: {
            npcName: payload.npcName,
            npcSprite: payload.npcSprite,
          },
        },
      });
    });
  }, [openUI]);

  // Intercept shop counter fox interaction to open shop UI instead of dialogue
  // Specific NPCs trigger the shop UI instead of normal dialogue
  useEffect(() => {
    if (activeNPC === 'shop_counter_fox') {
      setActiveNPC(null);
      openUI('shopUI', { activeShopId: 'shop' });
    } else if (activeNPC === 'mushra_shop') {
      setActiveNPC(null);
      openUI('shopUI', { activeShopId: 'mushras_shop' });
    }
  }, [activeNPC, openUI]);

  // Shopkeepers who chat first (Nigel) open their shop from a dialogue reply
  useEffect(
    () =>
      eventBus.on(GameEvent.NPC_SHOP_OPENED, ({ shopId }) => {
        setActiveNPC(null);
        openUI('shopUI', { activeShopId: shopId });
      }),
    [openUI]
  );

  // Cooking needs a fire (#151/#157): E/C keys, the touch action button and the
  // "Cook here" button all open the recipe book through this one gate.
  const openCooking = useCallback(() => {
    handleOpenCooking(playerPosRef.current, mapManager.getCurrentMapId(), {
      onOpenRecipeBook: () => openUI('recipeBook'),
      onShowToast: showToast,
    });
  }, [playerPosRef, openUI, showToast]);

  // Setup keyboard controls
  useKeyboardControls({
    playerPosRef,
    activeNPC,
    isTitleScreenActive: showSplashScreen || needsLandscape,
    showHelpBrowser: ui.helpBrowser,
    showRecipeBook: ui.recipeBook,
    showJournal: ui.journal,
    showInventory: ui.inventory,
    showShopUI: ui.shopUI,
    showViewingPhoto: !!viewingPhoto,
    showRadialMenu: radialMenuVisible,
    showBrewingUI: ui.brewingUI,
    showGiftModal: ui.giftModal,
    showGlamourModal: ui.glamourModal,
    showBasketModal: ui.basketModal,
    showHarvestFeastModal: ui.harvestFeastModal,
    showMagicBook: ui.magicBook,
    showPhotoAlbum: ui.photoAlbum,
    showDevTools: ui.devTools,
    showMiniGame: ui.miniGame,
    selectedItemSlot,
    inventoryItems,
    keysPressed,
    onShowCharacterCreator: () => openUI('characterCreator'),
    onSetActiveNPC: setActiveNPC,
    onSetDebugOpen: setDebugOpen,
    // The debug hotkeys pass an updater (`prev => !prev`); treating it as a boolean
    // made every press "open", so the key could never close its panel.
    onSetShowDevTools: (show) =>
      typeof show === 'function'
        ? toggleUI('devTools')
        : show
          ? openUI('devTools')
          : closeUI('devTools'),
    onSetShowSpriteEditor: (show) =>
      typeof show === 'function'
        ? toggleUI('spriteEditor')
        : show
          ? openUI('spriteEditor')
          : closeUI('spriteEditor'),
    onSetShowVFXTestPanel: (show) =>
      typeof show === 'function'
        ? toggleUI('vfxTestPanel')
        : show
          ? openUI('vfxTestPanel')
          : closeUI('vfxTestPanel'),
    onSetShowHelpBrowser: (show: boolean) =>
      show ? openUI('helpBrowser') : closeUI('helpBrowser'),
    onOpenCooking: openCooking,
    onSetShowRecipeBook: (show: boolean) => (show ? openUI('recipeBook') : closeUI('recipeBook')),
    onSetShowJournal: (show: boolean) => (show ? openUI('journal') : closeUI('journal')),
    onSetShowInventory: (show: boolean) => (show ? openUI('inventory') : closeUI('inventory')),
    onSetShowShopUI: (show) => {
      if (show && (currentMapId === 'shop' || currentMapId === 'mushras_shop')) {
        openUI('shopUI');
      } else {
        closeUI('shopUI');
      }
    },
    onCloseViewingPhoto: () => setViewingPhoto(null),
    onSetShowRadialMenu: setRadialMenuVisible,
    onSetShowBrewingUI: (show: boolean) => (show ? openUI('brewingUI') : closeUI('brewingUI')),
    onSetShowGiftModal: (show: boolean) => (show ? openUI('giftModal') : closeUI('giftModal')),
    onSetShowGlamourModal: (show: boolean) =>
      show ? openUI('glamourModal') : closeUI('glamourModal'),
    onSetShowBasketModal: (show: boolean) =>
      show ? openUI('basketModal') : closeUI('basketModal'),
    onSetShowHarvestFeastModal: (show: boolean) =>
      show ? openUI('harvestFeastModal') : closeUI('harvestFeastModal'),
    onSetShowMagicBook: (show: boolean) => (show ? openUI('magicBook') : closeUI('magicBook')),
    onSetShowPhotoAlbum: (show: boolean) => (show ? openUI('photoAlbum') : closeUI('photoAlbum')),
    onSetPlayerPos: setPlayerPos,
    onMapTransition: handleMapTransition,
    onFarmUpdate: handleFarmUpdate,
    onFarmActionAnimation: handleFarmActionAnimation,
    onShowToast: showToast,
    onSetSelectedItemSlot: setSelectedItemSlot,
    onToggleEmoteWheel: toggleEmoteWheel,
    onStartChat: startComposingChat,
  });

  /**
   * Capture the current game viewport and store the photo in inventory.
   * Defined here (before useTouchControls) so it can be passed as a stable callback.
   */
  const handleTakePhoto = useCallback(async () => {
    if (!canvasRef.current) {
      console.warn('[App] Cannot take photo — canvas not available');
      return;
    }

    // Play shutter sound immediately — before the async capture so it fires in sync with the flash
    audioManager.playSfx('sfx_camera_shutter');

    try {
      const dataUrl = await captureGameViewport(canvasRef.current);
      const currentCount = inventoryManager.getPhotos().length;
      const exposureNumber = currentCount + 1;

      const photo: Photo = {
        id: `photo_${Date.now()}`,
        dataUrl,
        photoName: `Photo #${exposureNumber}`,
        exposureNumber,
        takenAt: Date.now(),
      };

      const added = inventoryManager.addPhoto(photo);
      if (!added) {
        showToast('No exposures left — send some photos to your album first.', 'warning');
        return;
      }

      const remaining = CAMERA.MAX_EXPOSURES - (currentCount + 1);
      showToast(
        `Photo taken! ${remaining} exposure${remaining !== 1 ? 's' : ''} remaining.`,
        'success'
      );

      eventBus.emit(GameEvent.PHOTO_TAKEN, { photo, exposuresRemaining: remaining });
    } catch (err) {
      console.error('[App] Photo capture failed:', err);
      showToast('Could not take photo. Please try again.', 'error');
    }
  }, [showToast]);

  // Setup touch controls
  const touchControls = useTouchControls({
    playerPosRef,
    selectedItemSlot,
    inventoryItems,
    keysPressed,
    onShowCharacterCreator: () => openUI('characterCreator'),
    onOpenCooking: openCooking,
    onSetActiveNPC: setActiveNPC,
    onSetPlayerPos: setPlayerPos,
    onMapTransition: handleMapTransition,
    onFarmUpdate: handleFarmUpdate,
    onFarmActionAnimation: handleFarmActionAnimation,
    onShowToast: showToast,
    onTakePhoto: handleTakePhoto,
  });

  // ═══════════════════════ GAME LOOP (requestAnimationFrame) ═══════════════════════
  // Per-frame inputs that change with UI state, mirrored into a ref during
  // render (same pattern as currentMapIdRef) so gameLoop is not rebuilt on them.
  const loopStateRef = useRef({
    activeNPC,
    isCutscenePlaying,
    activeChainPopup,
    miniGame: ui.miniGame,
  });
  loopStateRef.current = { activeNPC, isCutscenePlaying, activeChainPopup, miniGame: ui.miniGame };

  const gameLoop = useCallback(() => {
    // Track frame-to-frame timing for performance metrics
    performanceMonitor.tick();
    recordSessionFrame();

    // Read the pause conditions and map through refs so this callback keeps one
    // identity. When they were dependencies, opening or closing any dialogue
    // rebuilt the loop, and the effect that owns it then cancelled the rAF,
    // cleared the farm interval and flushed and restarted the shared-farm
    // Firestore sync — a stall on every conversation.
    const { activeNPC, isCutscenePlaying, activeChainPopup, miniGame } = loopStateRef.current;
    const currentMapId = currentMapIdRef.current;

    // Calculate delta time for frame-rate independent movement
    const now = Date.now();
    const deltaTime = Math.min((now - lastFrameTime.current) / 1000, 0.1); // Cap at 100ms to avoid huge jumps
    lastFrameTime.current = now;

    // Advance remote players (interpolation) and publish our own position.
    // Runs before the dialogue/cutscene early-return below: other players should
    // keep walking around while you are mid-conversation.
    tickMultiplayer(now);

    // Update NPCs (they continue moving even when dialogue is open)
    // NPC movement triggers NPC_MOVED event via EventBus
    // Pass player position for proximity-triggered state changes (e.g., possum playing dead)
    npcManager.updateNPCs(deltaTime, playerPosRef.current);

    // Slow world bookkeeping, polled once a second rather than every frame: a
    // season changes weekly and fairies spawn on a five-second clock, but each
    // of these read the clock and re-filtered the map's NPC list per frame.
    if (now - lastWorldCheckTime.current >= TIMING.WORLD_CHECK_MS) {
      lastWorldCheckTime.current = now;

      // Check for season changes and update NPC locations if needed
      // Season changes trigger NPC_MOVED event via EventBus
      npcManager.checkSeasonChange();

      // Check for fairy spawns/despawns (time-based attraction system)
      const currentNPCs = npcManager.getCurrentMapNPCs();

      // Check for fairies to despawn (happens at dawn)
      // removeDynamicNPC emits NPC_DESPAWNED event
      const fairyIdsToDespawn = fairyAttractionManager.getFairiesToDespawn(currentNPCs);
      fairyIdsToDespawn.forEach((npcId) => {
        npcManager.removeDynamicNPC(npcId);
      });

      // Check for new fairies to spawn (happens at night near bluebells)
      // addDynamicNPC emits NPC_SPAWNED event
      const newFairies = fairyAttractionManager.updateFairySpawns(currentMapId, currentNPCs);
      newFairies.forEach((fairy) => {
        npcManager.addDynamicNPC(fairy);
      });
    }

    // Pause movement when dialogue, cutscene, event chain popup, or a full-screen mini-game is active
    if (activeNPC || isCutscenePlaying || activeChainPopup || miniGame) {
      // The world still animates, and a teleport mid-dialogue still has to show.
      syncViewFrame();
      updateAnimations(deltaTime);
      animationFrameId.current = requestAnimationFrame(gameLoop);
      return;
    }

    // Check event chain tile triggers, objectives and position-based cutscene
    // triggers (throttled together — all three are "is the player near X" tests)
    if (now - lastChainCheckTime.current >= TIMING.EVENT_CHAIN_CHECK_MS) {
      lastChainCheckTime.current = now;
      checkChainProximity(currentMapId, playerPosRef.current.x, playerPosRef.current.y);
      // Not behind the title page: a scene started there plays to nobody, and
      // Continue then finds the season's scene already used up (#205).
      if (!showSplashScreen && !isLoadingCutscene) {
        cutsceneManager.checkAndTriggerCutscenes({
          playerPosition: playerPosRef.current,
          currentMapId,
        });
      }
    }

    // Check seasonal festival decoration placement/removal (throttled)
    if (now - lastSeasonalEventCheckTime.current >= TIMING.SEASONAL_EVENT_CHECK_MS) {
      lastSeasonalEventCheckTime.current = now;
      seasonalEventManager.check();
      wreathWorkshopManager.check();
      snowAngelManager.check();
      snowmanManager.check();
      harvestFeastManager.check(playerPosRef.current);
      yuleCelebrationManager.check(playerPosRef.current);
      // Gated the same way as the position-based cutscene check below — the
      // catch-up recap must not interrupt dialogue or another cutscene.
      if (!activeNPC && !isCutscenePlaying && !showSplashScreen && !isLoadingCutscene) {
        harvestFeastManager.checkCatchUpCutscene();
        yuleCelebrationManager.checkCatchUpCutscene();
      }
      const harvestFeastNudge = harvestFeastManager.consumePendingPlayerNudge();
      if (harvestFeastNudge) {
        teleportPlayer(harvestFeastNudge);
      }
      const yuleNudge = yuleCelebrationManager.consumePendingPlayerNudge();
      if (yuleNudge) {
        teleportPlayer(yuleNudge);
      }
    }

    // Update player movement (handles input, animation, collision, and position)
    const movementResult = updateMovement(deltaTime, now);
    isMovingRef.current = movementResult.isMoving;

    // Standing-tile tests: is the player within a lava lake's sprite footprint,
    // or resting on a placed bed, bench or armchair? Both scan the map and the
    // placed items, so they are re-evaluated when the player changes tile (or
    // after a short while on the same tile, in case furniture appears under
    // them), not on every frame.
    const { x: _ptx, y: _pty } = getTileCoords(playerPosRef.current);
    const standing = standingTileRef.current;
    if (
      standing.tileX !== _ptx ||
      standing.tileY !== _pty ||
      standing.mapId !== currentMapId ||
      now - standing.checkedAt >= TIMING.EVENT_CHAIN_CHECK_MS
    ) {
      standing.tileX = _ptx;
      standing.tileY = _pty;
      standing.mapId = currentMapId;
      standing.checkedAt = now;
      standing.isOnLavaLake = getLavaLakeAnchor(_ptx, _pty) !== null;
      standing.restingEffect = getRestingFurnitureEffect(playerPosRef.current, currentMapId);
    }
    const isOnLavaLake = standing.isOnLavaLake;
    const restingEffect = standing.restingEffect;
    const isOnBed = restingEffect === 'sleep';
    const isOnBench = restingEffect === 'rest';

    // Drive the sleep animation off the same test, but only re-render when it flips —
    // this runs every frame.
    if (restingEffect !== restingEffectRef.current) {
      restingEffectRef.current = restingEffect;
      setRestingEffect(restingEffect);
    }

    // Update stamina (drain when walking, restore when at home/bed/bench, drain on lava lake)
    staminaManager.update(
      deltaTime,
      movementResult.isMoving,
      currentMapId,
      isOnLavaLake,
      isOnBed,
      isOnBench
    );

    // Where the world sits now that the player has moved, then draw: camera,
    // player sprite, NPCs, weather. None of this goes through React — the
    // player position reached React as a throttled snapshot inside
    // updateMovement, if at all this frame (§6A).
    syncViewFrame();
    updateAnimations(deltaTime);

    animationFrameId.current = requestAnimationFrame(gameLoop);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- updateAnimations and syncViewFrame are stable useCallbacks destructured from usePixiRenderer/useViewFrame below this line; activeNPC, isCutscenePlaying, activeChainPopup, ui.miniGame and currentMapId are read through loopStateRef/currentMapIdRef on purpose (see the comment at the top of the loop)
  }, [
    updateMovement,
    checkChainProximity,
    tickMultiplayer,
    isMovingRef,
    playerPosRef,
    showSplashScreen,
    isLoadingCutscene,
  ]);

  // Disabled automatic transitions - now using action key (E or Enter)

  // Initialize game on startup (only once)
  // Phase 1: Fast core init → start loading cutscene
  // Phase 2: Slow asset loading runs in parallel with cutscene
  useEffect(() => {
    // Phase 1: Fast synchronous core init (~100ms)
    try {
      initializeGameCore();
    } catch (err) {
      console.error('[App] Core init failed:', err);
    }

    // Register cutscenes immediately (was previously a separate useEffect)
    cutsceneManager.registerCutscenes(ALL_CUTSCENES);
    const completedCutscenes = gameState.getCompletedCutscenes();
    const lastSeasonTriggered = gameState.getLastSeasonTriggered();
    cutsceneManager.loadState(completedCutscenes, lastSeasonTriggered);

    // handlePlay starts any due scene after this state has been restored.
    // isLoadingCutscene covers the world and blocks prompts until then.

    // Phase 2: Slow async asset loading (runs in parallel with cutscene)
    const initAssets = async () => {
      await initializeGameAssets(currentMapId, setIsMapInitialized, {
        onProgress: (loaded, total) => {
          // Asset preload is ~half the total loading (other half is PixiJS textures)
          setLoadingProgress(total > 0 ? (loaded / total) * 0.5 : 0);
        },
      });

      // A hard refresh while standing in the Strength Trial (saved position
      // restored via gameState.getPlayerLocation() into the currentMapId initial
      // state above) restarts it fresh — every boulder back in place — so its
      // hitboxes can be recalibrated by repeatedly reloading rather than
      // replaying the whole Wizard Trials approach each time. Must run after
      // initializeGameAssets, not in its own earlier-declared mount effect:
      // eventChainManager.initialise() (which loads the chain's YAML) happens
      // inside initializeGameAssets, so starting the chain any earlier fails
      // silently ("Unknown chain") and boulder clicks go dead for the session.
      if (currentMapId === 'strength_trial') {
        restartWizardTrialsStrength();
      }

      // Set initial map in NPC manager
      npcManager.setCurrentMap(currentMapId);

      // Check for validation errors after initialization
      if (hasValidationErrors()) {
        const errors = getValidationErrors();
        setMapErrors(errors);
        console.error('[App] Map validation errors detected - game will not load until fixed');
        return;
      }

      // Load inventory AFTER game initialization completes
      setInventoryItems(convertInventoryToUI());
      debugLog('App', 'Inventory loaded after game initialization');
    };

    initAssets();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only by design: initAssets reads currentMapId once to load/regenerate the saved map; the effect must not re-run when the player changes maps
  }, []); // Only run once on mount

  // Use the ordinary Continue path after cutscene registration. Cancel the
  // first scheduled start when StrictMode replays the mount effects.
  useEffect(() => {
    if (!autoResume) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) handlePlay();
    });
    return () => {
      cancelled = true;
    };
  }, [autoResume, handlePlay]);

  // Debug logging for DevTools state
  useEffect(() => {
    debugLog('App', 'ui.devTools changed to:', ui.devTools);
  }, [ui.devTools]);

  // Set up game loop and farm update interval after map is initialized
  // Note: Keyboard event listeners now managed by useKeyboardControls hook
  useEffect(() => {
    if (!isMapInitialized) return;

    animationFrameId.current = requestAnimationFrame(gameLoop);

    // Update farm plots every 2 seconds to check for crop growth and visual updates
    // FarmManager emits FARM_PLOT_CHANGED events which trigger re-renders via useGameEvents
    const farmUpdateInterval = setInterval(() => {
      farmManager.updateAllPlots();
    }, 2000); // Check every 2 seconds for smoother visual updates

    // Start shared farm sync if already on a shared map (e.g. game loaded from save on village)
    if (SHARED_FARM_MAP_IDS.has(currentMapId)) {
      farmManager.startSharedSync();
      npcGardenManager.setActiveMap(currentMapId);
    }

    return () => {
      if (animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
      }
      clearInterval(farmUpdateInterval);
      farmManager.stopSharedSync(); // Flush and stop shared farm sync on unmount
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the belt-and-braces startSharedSync for loading a save straight onto a shared map; the map-transition handler owns the shared-sync lifecycle, and re-running this per map change would cancel/restart the rAF loop and flush shared sync on every transition
  }, [isMapInitialized, gameLoop]);

  // Freeze/unfreeze NPC movement during dialogue
  useEffect(() => {
    if (activeNPC) {
      npcManager.setNPCDialogueState(activeNPC, true);
    }
    // Cleanup: unfreeze when dialogue closes
    return () => {
      if (activeNPC) {
        npcManager.setNPCDialogueState(activeNPC, false);
      }
    };
  }, [activeNPC]);

  const mapWidth = currentMap ? currentMap.width : 50;
  const mapHeight = currentMap ? currentMap.height : 30;

  // Memoize compact mode for touch controls to avoid synchronous DOM reads on every render
  const isCompactMode = useMemo(() => {
    return isCompactTouchLayout(viewportSize.height);
  }, [viewportSize.height]);
  const dpadHidden = useDpadHidden(
    isTouchDevice ? getTouchLayoutTier(viewportSize.height) : 'regular'
  );
  const touchLayout = useMemo(
    () => getTouchLayout(viewportSize.height, dpadHidden),
    [viewportSize.height, dpadHidden]
  );

  useEffect(() => {
    setDiagnosticView({ touchTier: isTouchDevice ? touchLayout.tier : 'none', dpadHidden });
  }, [isTouchDevice, touchLayout.tier, dpadHidden]);

  // One pre-zoom transform for artwork, entities, labels, and pointer inversion,
  // computed at two rates: the loop writes viewFrameRef every frame from the
  // live position (PixiJS, the DOM world layer's transform, click mapping);
  // React gets `view` from its snapshot for the overlays below.
  const viewFrameInputs = useMemo(
    () => ({
      map: currentMap,
      mapWidth,
      mapHeight,
      viewport: viewportSize,
      roomViewport,
      viewportScale,
      zoom,
      cameraAnchorLiftTiles: isMobileInteriorCamera
        ? playerBodyHeight /
          (TILE_SIZE * viewportScale * (getRoomArtworkSize(currentMap)?.layerScale ?? 1)) /
          2
        : 0,
      bottomInset: interiorFraming.anchorInset,
      // Touch, tiled maps: let edge rows scroll out from under the controls (#157).
      cameraOverscroll: getCameraOverscroll(isTouchDevice, currentMap?.renderMode, touchLayout),
    }),
    [
      currentMap,
      mapWidth,
      mapHeight,
      viewportSize,
      roomViewport,
      viewportScale,
      zoom,
      isMobileInteriorCamera,
      playerBodyHeight,
      interiorFraming.anchorInset,
      isTouchDevice,
      touchLayout,
    ]
  );
  const { viewFrameRef, worldLayerRef, syncViewFrame, view } = useViewFrame(
    viewFrameInputs,
    playerPos,
    playerPosRef
  );
  const { cameraX, cameraY } = view;
  const effectiveGridOffset = view.gridOffset;
  const effectiveTileSize = view.tileSize;

  // Debug: Log touch device status
  useEffect(() => {
    debugLog('App', 'Touch device detection:', isTouchDevice);
    debugLog('App', 'Mouse controls will be:', isTouchDevice ? 'DISABLED' : 'ENABLED');
  }, [isTouchDevice]);

  // Setup mouse controls (must be after camera hook)
  useMouseControls({
    containerRef: gameContainerRef,
    cameraX: cameraX,
    cameraY: cameraY,
    zoom: zoom,
    onCanvasClick: handleCanvasClick,
    onContextClick: handleContextClick,
    enabled: !isTouchDevice, // Disable mouse controls on touch devices
    effectiveTileSize:
      currentMap?.renderMode === 'background-image' ? effectiveTileSize : undefined,
    gridOffset: currentMap?.renderMode === 'background-image' ? effectiveGridOffset : undefined,
    viewFrameRef,
  });

  // Performance optimization: Cache season and time lookups (don't call TimeManager for every tile/animation)
  const currentTime = TimeManager.getCurrentTime();
  const currentSeason = currentTime.season;
  const seasonKey = currentSeason.toLowerCase() as 'spring' | 'summer' | 'autumn' | 'winter';
  // timeOfDay comes from state directly (for reactivity)

  // Use viewport culling hook for performance optimization
  const {
    minX: visibleTileMinX,
    maxX: visibleTileMaxX,
    minY: visibleTileMinY,
    maxY: visibleTileMaxY,
  } = useViewportCulling({
    cameraX,
    cameraY,
    mapWidth,
    mapHeight,
    margin: 1,
    zoom,
  });

  // Create visible range object for rendering (memoized to prevent unnecessary re-renders)
  const visibleRange = useMemo(
    () => ({
      minX: visibleTileMinX,
      maxX: visibleTileMaxX,
      minY: visibleTileMinY,
      maxY: visibleTileMaxY,
    }),
    [visibleTileMinX, visibleTileMaxX, visibleTileMinY, visibleTileMaxY]
  );

  // Magic effect callbacks for potion usage
  const magicEffectCallbacks: MagicEffectCallbacks = useMemo(
    () => ({
      setWeather: (weather: WeatherType) => {
        setCurrentWeather(weather);
        gameState.setWeather(weather);
        // Update weather layer if initialized
        if (weatherLayerRef.current) {
          weatherLayerRef.current.setWeather(weather);
        }
      },
      refreshTime: () => {
        // Force time update - TimeManager is singleton, just need to trigger UI refresh
        // EventBus handles re-renders via TIME_CHANGED events
        const time = TimeManager.getCurrentTime();
        eventBus.emit(GameEvent.TIME_CHANGED, {
          hour: time.hour,
          timeOfDay: time.hour >= 6 && time.hour < 20 ? 'day' : 'night',
        });
      },
      setPlayerScale: (scale: number) => {
        setPlayerScale(scale);
      },
      getPlayerScale: () => playerScale,
      setPlayerSizeTier: (tier: SizeTier) => {
        setPlayerSizeTier(tier);
      },
      getPlayerSizeTier: () => playerSizeTier,
      teleportPlayer: (mapId: string, position: Position) => {
        handleMapTransition(mapId, position);
      },
      openCharacterCreator: () => {
        openUI('characterCreator');
      },
      showToast: (message: string, type?: 'success' | 'info' | 'warning') => {
        showToast(message, type || 'info');
      },
      refreshFarmPlots: () => {
        // EventBus handles re-renders via FARM_PLOT_CHANGED events
        eventBus.emit(GameEvent.FARM_PLOT_CHANGED, {});
      },
      getCurrentMapId: () => currentMapId,
      getPlayerPosition: () => playerPosRef.current,
      triggerVFX: (vfxType: string, position?: Position) => {
        // Trigger visual effect at player position or specified position
        triggerVFX(vfxType, position || playerPosRef.current);
      },
      // Verdant Surge: Clear forage cooldowns on current map
      clearForageCooldowns: () => {
        return gameState.clearForageCooldownsOnMap(currentMapId);
      },
      // Quality Blessing: Set all crops on current map to excellent quality
      setAllCropsQuality: (quality: 'normal' | 'good' | 'excellent') => {
        const count = farmManager.setAllCropsQuality(currentMapId, quality);
        // Save updated farm plots
        characterData.saveFarmPlots(farmManager.getAllPlots());
        return count;
      },
      // Abundant Harvest: Apply max seed drop blessing to all crops on current map
      applyAbundantHarvest: () => {
        const count = farmManager.applyAbundantHarvest(currentMapId);
        // Save updated farm plots
        characterData.saveFarmPlots(farmManager.getAllPlots());
        return count;
      },
      // Healing Salve: Restore partial stamina (uses staminaManager for EventBus)
      restoreStamina: (amount: number) => {
        staminaManager.restoreFromPotion(amount);
      },
      // Wakefulness Brew: Restore stamina to full (uses staminaManager for EventBus)
      restoreStaminaFull: () => {
        staminaManager.restoreFromPotion(STAMINA.MAX);
      },
      // Floating/Flying Potions: Set movement effect with duration
      setMovementEffect: (mode: 'floating' | 'flying', durationMs: number) => {
        gameState.setMovementEffect(mode, durationMs);
      },
      // Active potion effect tracking (for Beast Tongue, Beastward, etc.)
      setActivePotionEffect: (effectType: string, durationMs: number) => {
        gameState.setActivePotionEffect(effectType, durationMs);
      },
      hasActivePotionEffect: (effectType: string) => {
        return gameState.hasActivePotionEffect(effectType);
      },
      // Glamour Draught: Open NPC selection modal for disguise
      openGlamourModal: () => {
        openUI('glamourModal');
      },
      // Fairy Form Potion: shrink player to fairy size for a duration
      setFairyForm: (active: boolean, durationMs?: number) => {
        // Clear any pending fairy form timers (handles early deactivation via DevTools etc.)
        fairyFormTimersRef.current.forEach(clearTimeout);
        fairyFormTimersRef.current = [];

        gameState.setFairyForm(active, durationMs ?? null);
        setFairyForm(active);
        setIsFairyFormFading(false);

        if (active) {
          setPlayerSizeTier(-3 as SizeTier);
          setPlayerScale(0.25);

          if (durationMs) {
            // 10 minutes remaining warning
            fairyFormTimersRef.current.push(
              setTimeout(
                () => {
                  showToast('Your fairy form will fade in 10 minutes.', 'info');
                },
                durationMs - 10 * 60 * 1000
              )
            );
            // 1 minute remaining warning
            fairyFormTimersRef.current.push(
              setTimeout(
                () => {
                  showToast('Your fairy form is fading fast — only a minute left!', 'warning');
                },
                durationMs - 60 * 1000
              )
            );
            // Start flicker at 30 seconds remaining
            fairyFormTimersRef.current.push(
              setTimeout(
                () => {
                  setIsFairyFormFading(true);
                },
                durationMs - 30 * 1000
              )
            );
            // Auto-revert at expiry
            fairyFormTimersRef.current.push(
              setTimeout(() => {
                gameState.setFairyForm(false);
                setFairyForm(false);
                setIsFairyFormFading(false);
                setPlayerSizeTier(0 as SizeTier);
                setPlayerScale(1.0);
                showToast('Your fairy form has worn off.', 'info');
              }, durationMs)
            );
          }
        } else {
          setPlayerSizeTier(0 as SizeTier);
          setPlayerScale(1.0);
        }
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the callbacks read refs, singletons and the mount-captured handleMapTransition (which reads currentMapIdRef by design); currentMapId/playerScale/playerSizeTier are the real invalidation triggers
    [currentMapId, playerScale, playerSizeTier, triggerVFX]
  );

  // Handle potion usage from inventory click
  const handlePotionUse = useCallback(
    (itemId: string) => {
      const item = getItem(itemId);
      if (!item || item.category !== ItemCategory.POTION) {
        return false;
      }

      // Check if we have this potion
      if (inventoryManager.getQuantity(itemId) <= 0) {
        showToast("You don't have any of those!", 'warning');
        return false;
      }

      // Use the potion effect
      const result = applyPotionEffect(itemId, magicEffectCallbacks);

      if (result.success) {
        // Play magic sound effect
        audioManager.playSfx('sfx_magic_transition');
        // Remove one potion from inventory (triggers EventBus INVENTORY_CHANGED)
        inventoryManager.removeItem(itemId, 1);
        return true;
      }

      return false;
    },
    [magicEffectCallbacks, showToast]
  );

  // Handle eating food directly from inventory
  const handleFoodEat = useCallback(
    (item: InventoryItem) => {
      if (inventoryManager.getQuantity(item.id) <= 0) {
        showToast("You don't have any of those!", 'warning');
        return;
      }
      const recipeId = FOOD_TO_RECIPE_ID[item.id];
      const isMastered =
        STAMINA.ALWAYS_MASTERED_FOODS.includes(item.id) ||
        (recipeId ? cookingManager.isRecipeMastered(recipeId) : false);
      const restored = staminaManager.eatFood(item.id, isMastered);
      inventoryManager.removeItem(item.id, 1);
      const masteryNote = isMastered ? ' ⭐' : '';
      showToast(
        `Ate ${item.name}${masteryNote}. Restored ${Math.round(restored)} stamina.`,
        'success'
      );
      closeUI('inventory');
    },
    [showToast, closeUI]
  );

  // Handle inventory reorder (drag-drop)
  const handleInventoryReorder = useCallback((fromItemId: string, toItemId: string) => {
    inventoryManager.swapInventoryItems(fromItemId, toItemId);
    // EventBus will trigger inventory update automatically
  }, []);

  // PixiJS renderer hook - manages all PixiJS rendering layers
  const {
    isPixiInitialized,
    backgroundImageLayerRef,
    weatherManagerRef,
    weatherLayerRef,
    highlightLayerRef,
    thoughtBubbleLayerRef,
    updateAnimations,
    canvasKey,
  } = usePixiRenderer({
    onMapReady: setLoadedMapId,
    // Mobile keeps the title/account screen free of the world GPU allocation.
    // Desktop retains background warming for a fast Play transition.
    enabled: USE_PIXI_RENDERER && (!getCachedPerformanceSettings().isMobile || !showSplashScreen),
    canvasRef,
    mapConfig: {
      isMapInitialized,
      currentMapId,
      currentMap,
      currentWeather,
    },
    viewport: {
      viewFrameRef,
      visibleRange,
      viewportScale,
      viewportSize,
      effectiveTileSize,
      roomViewport,
      groundPlayers: isMobileInteriorCamera,
      zoom,
    },
    player: {
      playerPosRef,
      directionRef,
      animationFrameRef,
      sprites: playerSprites,
      isFairyForm,
      characterId: selectedCharacterId,
      playerScale,
      movementMode,
      isFairyFormFading,
    },
    timing: {
      seasonKey,
      timeOfDay,
    },
    triggers: {
      farmUpdateTrigger,
      placedItemsUpdateTrigger,
      renderVersion,
      npcUpdateTrigger,
    },
    onTextureProgress: useCallback((loaded: number, total: number) => {
      // Texture loading is the second half of progress (0.5 - 1.0)
      setLoadingProgress(total > 0 ? 0.5 + (loaded / total) * 0.5 : 0.5);
    }, []),
    // The renderer noticed a window size the resize listener never reported
    // (Safari); culling and the camera read viewportSize, so update it too.
    onWindowSizeChanged: useCallback((width: number, height: number) => {
      setViewportSize((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height }
      );
    }, []),
  });

  // Cycle thought bubbles through pending NPCs every 15 seconds
  useEffect(() => {
    if (!isYuleCelebrationActive) return;
    const id = setInterval(() => setYuleThoughtBubbleIndex((i) => i + 1), 15_000);
    return () => clearInterval(id);
  }, [isYuleCelebrationActive]);

  // Drive the PixiJS thought bubble layer from state
  useEffect(() => {
    if (!thoughtBubbleLayerRef.current) return;

    if (!isYuleCelebrationActive || currentMapId !== 'village') {
      thoughtBubbleLayerRef.current.hide();
      return;
    }

    const pendingIds = YULE_NPC_CONFIGS.map((c) => c.celebrationId).filter(
      (id) => !yuleGiftsReceived.has(id) && yuleNpcWishes[id]
    );

    if (pendingIds.length === 0) {
      thoughtBubbleLayerRef.current.hide();
      return;
    }

    const activeId = pendingIds[yuleThoughtBubbleIndex % pendingIds.length];
    const itemId = yuleNpcWishes[activeId];
    if (!itemId) {
      thoughtBubbleLayerRef.current.hide();
      return;
    }

    const npc = npcManager.getNPCById(activeId);
    if (!npc) {
      thoughtBubbleLayerRef.current.hide();
      return;
    }

    const item = getItem(itemId);
    if (!item) {
      thoughtBubbleLayerRef.current.hide();
      return;
    }

    const config = YULE_NPC_CONFIGS.find((c) => c.celebrationId === activeId);
    const npcName = config?.displayName ?? npc.name;

    thoughtBubbleLayerRef.current.show(npc, item.image ?? '', npcName, effectiveTileSize);
  }, [
    isYuleCelebrationActive,
    currentMapId,
    yuleNpcWishes,
    yuleGiftsReceived,
    yuleThoughtBubbleIndex,
    effectiveTileSize,
    thoughtBubbleLayerRef,
  ]);

  useNeighbourDownloads(loadedMapId === currentMapId ? currentMapId : null, seasonKey);

  // Game is fully ready when: loading mode active + cutscene animation done + PixiJS textures loaded
  const isGameReady = isLoadingCutscene && !isCutscenePlaying && isPixiInitialized;

  // Enter the world the moment it's ready, with no second click. Pressing Play
  // on the title screen is the player's "start" gesture; there used to be an
  // "Enter Game" button behind it, which meant clicking twice to begin because
  // loading now happens underneath the splash rather than after it. If the game
  // is already loaded when Play is pressed this fires immediately; if not, the
  // progress bar shows until it is.
  useEffect(() => {
    if (!showSplashScreen && isGameReady) {
      debugLog('App', 'Entering the game');
      setIsLoadingCutscene(false);
    }
  }, [showSplashScreen, isGameReady]);

  useMiniGamePreload(!showSplashScreen && !isLoadingCutscene);

  // Combined NPCs: npcManager NPCs + layer NPCs (for background-image rooms)
  // Used for interactions, indicators, and rendering
  const allNPCs = useMemo(() => {
    let npcs = npcManager.getCurrentMapNPCs();
    if (backgroundImageLayerRef.current) {
      // Pass currentMapId to prevent stale NPCs from wrong maps
      // Filter by visibility conditions (seasonal creatures, time-based NPCs)
      const layerNPCs = backgroundImageLayerRef.current
        .getLayerNPCs(currentMapId)
        .filter((npc) => npcManager.isNPCVisible(npc));
      if (layerNPCs.length > 0) {
        npcs = [...npcs, ...layerNPCs];
      }
    }
    // Deduplicate NPCs by ID (layer NPCs take precedence over map NPCs)
    const uniqueNPCs = Array.from(new Map(npcs.map((npc) => [npc.id, npc])).values());
    return uniqueNPCs;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- npcUpdateTrigger is a version counter: the NPCs read manager singletons, so the counter is the invalidation mechanism
  }, [currentMapId, npcUpdateTrigger, backgroundImageLayerRef]);

  // Keep NPCs ref in sync for collision detection
  useEffect(() => {
    npcsRef.current = allNPCs;
  }, [allNPCs]);

  // PixiJS effects have been moved to usePixiRenderer hook

  // Setup tile hover highlight (shows which tile mouse is over)
  // Must be after usePixiRenderer so highlightLayerRef is available
  useMouseHover({
    containerRef: gameContainerRef,
    cameraX,
    cameraY,
    zoom,
    currentMapId,
    isTouchDevice,
    highlightLayer: highlightLayerRef.current,
    playerPosRef,
    effectiveTileSize:
      currentMap?.renderMode === 'background-image' ? effectiveTileSize : undefined,
    gridOffset: currentMap?.renderMode === 'background-image' ? effectiveGridOffset : undefined,
    viewFrameRef,
  });

  // Environment controller - manages weather, time, ambient audio, item decay
  // setWeather and forceTimeUpdate available for DevTools/magic effects if needed
  const {
    setWeather: _setWeather,
    isWeatherVisible: _isWeatherVisible,
    forceTimeUpdate: _forceTimeUpdate,
  } = useEnvironmentController({
    currentMapId,
    currentWeather,
    setCurrentWeather,
    timeOfDay,
    setTimeOfDay,
    weatherManagerRef,
    weatherLayerRef,
    onShowToast: showToast,
  });

  // Title screen overlay. Deliberately NOT an early return: map/asset loading
  // (including mounting the PixiJS canvas below, once isMapInitialized flips
  // true) must keep proceeding on its normal schedule underneath while the
  // splash is up, exactly as it would with no splash at all. An early return
  // here previously blocked the canvas from ever mounting until Play was
  // pressed, which could leave the game stuck on a black screen with a frozen
  // loading bar once the splash *was* dismissed — the canvas-mounting effects
  // had already run once against a canvas that didn't exist yet, and never
  // got a reason to retry. SplashScreen renders itself as a fixed,
  // high-z-index overlay, so it just needs to be painted alongside whichever
  // branch below is currently rendering, not returned instead of it.
  /**
   * True only once the player is actually looking at the world: past the title
   * screen, past the loading cutscene, map ready, no cutscene running. Gates the
   * multiplayer UI, which has nothing sensible to say before then.
   */
  const isInWorld =
    !showSplashScreen && !isLoadingCutscene && !isCutscenePlaying && isMapInitialized;

  const villageNews = useVillageNews(isInWorld);
  const tinyPrompts = isTouchDevice && touchLayout.tier === 'tiny';
  const controlsActive = isInWorld && isTouchDevice && !isUIActive;
  const touchIdle = useTouchIdle(controlsActive && touchLayout.tier !== 'regular');
  useEffect(() => {
    if (controlsActive && takeMovementHint(touchLayout.tier)) {
      showToast('Tap where you want to go');
    }
  }, [controlsActive, touchLayout.tier, showToast]);
  const saveReminder = useSaveReminder(isTouchDevice);
  const [activityInvitationVisible, setActivityInvitationVisible] = useState(false);
  /** In-world prompts (quest cues, "Cook here") hide while anything else wants attention. */
  const worldPromptsBlocked =
    !isInWorld ||
    isUIActive ||
    !!activeChainPopup ||
    radialMenuVisible ||
    activityInvitationVisible ||
    saveReminder.showing ||
    villageNews.showing;

  // Over the title as well as the world, but never in the middle of a fight or a conversation.
  const saveConflict = (showSplashScreen || (isInWorld && !isUIActive)) && <SaveConflict />;
  const splashOverlay = showSplashScreen ? (
    <SplashScreen
      onPlay={handlePlay}
      title={getSplashLocationName(currentMapId, (id) => mapManager.getMap(id)?.name)}
      resume={getSplashResume(gameState.getSelectedCharacter(), TimeManager.getCurrentTime())}
    />
  ) : null;

  // Show character creator as full-screen replacement only on first launch (before map loads)
  // When opened mid-game (via settings), it renders as an overlay further below
  if (ui.characterCreator && !isMapInitialized) {
    return (
      <>
        <CharacterCreator onComplete={handleCharacterCreated} />
        {splashOverlay}
      </>
    );
  }

  // Show validation errors screen if there are map errors
  if (mapErrors.length > 0) {
    return (
      <div className="bg-red-900 text-white w-full h-full overflow-auto p-8 font-mono">
        <h1 className="text-3xl font-bold mb-4">⚠️ Map Validation Errors</h1>
        <p className="text-lg mb-6 text-red-200">
          The game cannot start until these errors are fixed. Check the map definition files.
        </p>
        <div className="space-y-6">
          {mapErrors.map((mapError, idx) => (
            <div
              key={idx}
              className={`p-4 rounded ${mapError.errors.length > 0 ? 'bg-red-800' : 'bg-yellow-800'}`}
            >
              <h2 className="text-xl font-bold mb-2">
                {mapError.errors.length > 0 ? '❌' : '⚠️'} Map: {mapError.mapId}
              </h2>
              {mapError.errors.length > 0 && (
                <div className="mb-2">
                  <h3 className="font-semibold text-red-300">Errors:</h3>
                  <ul className="list-disc list-inside ml-4">
                    {mapError.errors.map((err, i) => (
                      <li key={i} className="text-red-100">
                        {err}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {mapError.warnings.length > 0 && (
                <div>
                  <h3 className="font-semibold text-yellow-300">Warnings:</h3>
                  <ul className="list-disc list-inside ml-4">
                    {mapError.warnings.map((warn, i) => (
                      <li key={i} className="text-yellow-100">
                        {warn}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="mt-8 p-4 bg-gray-800 rounded">
          <h3 className="font-bold mb-2">How to fix:</h3>
          <ol className="list-decimal list-inside space-y-1 text-gray-300">
            <li>
              Check the map files in{' '}
              <code className="bg-gray-700 px-1 rounded">maps/definitions/</code>
            </li>
            <li>Ensure grid dimensions match declared width/height</li>
            <li>Verify all rows have the same number of columns</li>
            <li>Check spawn points and transitions are within bounds</li>
            <li>Save the file - HMR will reload automatically</li>
          </ol>
        </div>
        {splashOverlay}
      </div>
    );
  }

  // Loading screen: show cutscene if active, otherwise simple text
  if (!isMapInitialized || !currentMap) {
    if (isLoadingCutscene && isCutscenePlaying) {
      // Season cutscene plays as the loading screen
      return (
        <div className="bg-black w-full h-full relative">
          <CutscenePlayer onComplete={handleLoadingCutsceneComplete} />
          <div
            className={`absolute bottom-0 left-0 right-0 h-1 bg-white/10 ${zClass(Z_CUTSCENE_PROGRESS)}`}
          >
            <div
              className="h-full bg-amber-600/50 transition-all duration-300 ease-out"
              style={{ width: `${loadingProgress * 100}%` }}
            />
          </div>
          {splashOverlay}
        </div>
      );
    }
    if (isLoadingCutscene && !isCutscenePlaying) {
      // Cutscene finished but map/assets still loading — show progress bar on black
      return (
        <div className="bg-black text-white/50 w-full h-full flex flex-col items-center justify-center">
          <div className="w-48 h-1 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-600/50 transition-all duration-300 ease-out"
              style={{ width: `${loadingProgress * 100}%` }}
            />
          </div>
          {splashOverlay}
        </div>
      );
    }
    return (
      <div className="bg-gray-900 text-white w-full h-full flex items-center justify-center">
        Loading map...
        {splashOverlay}
      </div>
    );
  }

  // ═══════════════════════════════ RENDER ═══════════════════════════════
  // `no-touch-callout` on the container: long-press is a game input here (it opens the
  // world context menu), and iOS answers an unguarded long press with its own callout,
  // which steals the gesture. Same reason the inventory grid carries the class.
  return (
    <div
      ref={gameContainerRef}
      data-game-world
      className="no-touch-callout text-white w-full h-full overflow-hidden font-sans relative select-none"
      style={{ backgroundColor: isMobileInteriorCamera ? '#302820' : '#5A7247' }}
    >
      {/* PixiJS Renderer (WebGL - High Performance) */}
      {/* Z_TILE_BACKGROUND ensures canvas stays below foreground parallax (z-250) and weather overlays */}
      {USE_PIXI_RENDERER && (
        // key: a lost WebGL context is recovered on a fresh canvas (issue #157)
        <canvas
          key={canvasKey}
          ref={canvasRef}
          className={`absolute top-0 left-0 ${zClass(Z_TILE_BACKGROUND)}`}
          style={{
            touchAction: isTouchDevice && zoomLimits.enabled ? 'none' : undefined,
            clipPath:
              interiorControlInset > 0 ? `inset(0 0 ${interiorControlInset}px 0)` : undefined,
          }}
        />
      )}

      {interiorControlInset > 0 && (
        <div
          data-game-ui
          aria-hidden="true"
          className="absolute bottom-0 left-0 right-0"
          style={{ height: interiorControlInset, zIndex: 1 }}
        />
      )}

      {/* DOM Tile Renderer (Only when PixiJS is disabled) */}
      {!USE_PIXI_RENDERER && (
        <div
          className="relative"
          style={{
            width: mapWidth * TILE_SIZE,
            height: mapHeight * TILE_SIZE,
            transform: `scale(${zoom}) translate(${-cameraX}px, ${-cameraY}px)`,
            transformOrigin: '0 0',
          }}
        >
          {/* Render Map Tiles */}
          <TileRenderer
            currentMap={currentMap}
            currentMapId={currentMapId}
            visibleRange={visibleRange}
            seasonKey={seasonKey}
            farmUpdateTrigger={farmUpdateTrigger}
            renderVersion={renderVersion}
          />
        </div>
      )}

      {/* Hybrid Layer: Sprites/Player/NPCs (Always rendered with DOM, works with both renderers) */}
      {/* For background-image rooms: no camera scroll, zoom only; overlays carry the pan in gridOffset */}
      {/* For tiled rooms: scrolls with the camera. The transform is NOT set here — the game
          loop writes it every frame (useViewFrame.syncViewFrame) so this layer tracks the
          canvas exactly while React only re-renders on the ~10 Hz position snapshot. */}
      <div
        ref={worldLayerRef}
        className="relative"
        style={{
          width: currentMap?.renderMode === 'background-image' ? '100%' : mapWidth * TILE_SIZE,
          height: currentMap?.renderMode === 'background-image' ? '100%' : mapHeight * TILE_SIZE,
          transformOrigin: '0 0',
          pointerEvents: 'none', // Allow clicks to pass through to canvas
        }}
      >
        {/* Foreground Image Layers are now rendered by PixiJS BackgroundImageLayer */}
        {/* (skipForeground: false enables full PixiJS rendering for background-image rooms) */}

        {/* Render Player as DOM element when PixiJS is disabled, or when the map opts in
            to DOM player so depth-sorted z-index keeps the player above midground DOM animations */}
        {(!USE_PIXI_RENDERER || currentMap?.useDOMPlayer) &&
          (() => {
            // Apply map's characterScale multiplier (default 1.0)
            // NOTE: viewportScale is already in effectiveTileSize, don't include it here
            const mapCharacterScale = currentMap?.characterScale ?? 1.0;
            const effectiveScale = spriteScale * mapCharacterScale * playerScale;
            // Calculate feet position for z-ordering (same as NPCs)
            const feetY = playerPos.y + 0.3;
            return (
              <img
                src={playerSpriteUrl}
                alt="Player"
                className={`absolute${isFairyFormFading ? ' animate-fairy-flicker' : ''}`}
                style={{
                  left:
                    (playerPos.x - (PLAYER_SIZE * effectiveScale) / 2) * effectiveTileSize +
                    (effectiveGridOffset?.x ?? 0),
                  top:
                    (playerPos.y - (PLAYER_SIZE * effectiveScale) / 2) * effectiveTileSize -
                    (isMobileInteriorCamera
                      ? playerGroundingOffset(
                          playerSpriteUrl,
                          PLAYER_SIZE * effectiveScale * effectiveTileSize
                        )
                      : 0) +
                    (effectiveGridOffset?.y ?? 0),
                  width: PLAYER_SIZE * effectiveScale * effectiveTileSize,
                  height: PLAYER_SIZE * effectiveScale * effectiveTileSize,
                  zIndex: Z_PLAYER + Math.floor(feetY),
                  // Flip sprite horizontally for fairy right-facing (uses left sprite flipped)
                  transform: shouldFlip ? 'scaleX(-1)' : undefined,
                }}
              />
            );
          })()}

        {/* Render NPCs as DOM elements when PixiJS is disabled */}
        {!USE_PIXI_RENDERER && (
          <NPCRenderer
            playerPos={playerPos}
            npcUpdateTrigger={npcUpdateTrigger}
            characterScale={currentMap?.characterScale}
            gridOffset={effectiveGridOffset}
          />
        )}

        {/* Render other players as DOM elements when PixiJS is disabled */}
        {!USE_PIXI_RENDERER && (
          <RemotePlayerOverlay
            characterScale={currentMap?.characterScale}
            gridOffset={effectiveGridOffset}
            tileSize={effectiveTileSize}
          />
        )}

        {/* Render Placed Items (food, decorations) - Between player and foreground */}
        {!USE_PIXI_RENDERER && (
          <PlacedItems
            key={`placed-items-${placedItemsUpdateTrigger}`}
            items={gameState.getPlacedItems(currentMap.id)}
            cameraX={cameraX}
            cameraY={cameraY}
            characterScale={currentMap.characterScale ?? 1.0}
            tileSize={effectiveTileSize}
            gridOffset={effectiveGridOffset}
          />
        )}

        {/* Weather effects now handled by PixiJS WeatherLayer */}

        {/* Transition indicators (rendered after foreground sprites so they're always visible) */}
        {/* For background-image rooms, pass gridOffset and effectiveTileSize for viewport scaling */}
        <TransitionIndicators
          tiny={tinyPrompts}
          onActivate={(transition) => {
            if (isCutscenePlaying || isUIActive) return;
            activateTransitionIndicator(
              transition,
              currentMap,
              playerPosRef.current,
              playerSizeTier,
              lastTransitionTime.current,
              (result) => {
                if (result.blocked && result.message) showToast(result.message, 'info');
                if (result.success && result.mapId && result.spawnPosition) {
                  if (result.hasDoor) audioManager.playSfx('sfx_door_open');
                  handleMapTransition(result.mapId, result.spawnPosition);
                }
              }
            );
          }}
          currentMap={currentMap}
          playerPos={playerPos}
          lastTransitionTime={lastTransitionTime.current}
          gridOffset={effectiveGridOffset}
          tileSize={effectiveTileSize}
        />

        {/* Mini-game location indicators (e.g. the Wizard Trials door) — same
            bobbing icon + tooltip affordance as real transitions, since these
            aren't in currentMap.transitions */}
        <MiniGameLocationIndicators
          tiny={tinyPrompts}
          currentMapId={currentMap.id}
          playerPos={playerPos}
          gridOffset={effectiveGridOffset}
          tileSize={effectiveTileSize}
        />

        {/* Cooking stations glow; beside one, a big "Cook here" button (#151/#157) */}
        <CookingStationIndicators
          tiny={tinyPrompts}
          currentMapId={currentMap.id}
          playerPos={playerPos}
          gridOffset={effectiveGridOffset}
          tileSize={effectiveTileSize}
          blocked={worldPromptsBlocked}
          onCook={openCooking}
        />

        {/* NPC interaction indicators (shows when player is near interactable NPCs) */}
        <NPCInteractionIndicators
          blocked={worldPromptsBlocked}
          onTalk={setActiveNPC}
          tappableNpcId={nearbyNpcId}
          onOpenActions={openNearbyNpcMenu}
          npcs={allNPCs}
          playerPos={playerPos}
          gridOffset={effectiveGridOffset}
          tileSize={effectiveTileSize}
        />

        {/* Debug: Show collision boxes for multi-tile sprites */}
        {/* For background-image rooms, pass gridOffset and effectiveTileSize for viewport scaling */}
        <DebugCollisionBoxes
          visible={showCollisionBoxes}
          currentMap={currentMap}
          gridOffset={effectiveGridOffset}
          tileSize={effectiveTileSize}
        />

        {isDebugOpen && (
          <DebugOverlay
            playerPos={playerPos}
            gridOffset={effectiveGridOffset}
            tileSize={effectiveTileSize}
          />
        )}

        {/* Farm Action Animation (icon above player) */}
        {farmActionAnimation && (
          <FarmActionAnimation
            key={farmActionKey}
            playerX={playerPos.x * TILE_SIZE}
            playerY={playerPos.y * TILE_SIZE}
            action={farmActionAnimation}
            onComplete={handleAnimationComplete}
          />
        )}

        {/* Splash Effect (when refilling watering can) */}
        {showSplashEffect && (
          <SplashEffect
            key={splashKey}
            screenX={playerPos.x * TILE_SIZE - cameraX}
            screenY={playerPos.y * TILE_SIZE - cameraY}
            onComplete={hideSplashEffect}
          />
        )}

        {/* Stamina bar above player head (subscribes to EventBus for stamina changes).
            Rendered inside this container (not screen space) so it inherits the same camera
            transform as the player sprite, and gridOffset/tileSize for background-image rooms. */}
        {!isCutscenePlaying && (
          <StaminaBar
            playerX={playerPos.x}
            playerY={playerPos.y}
            gridOffset={effectiveGridOffset}
            tileSize={effectiveTileSize}
            characterScale={currentMap?.characterScale ?? 1.0}
            lowThreshold={STAMINA.LOW_THRESHOLD}
            forceShow={restingEffect !== null}
          />
        )}

        {/* Drifting "z"s while the player sleeps in a bed or rests on a bench/armchair */}
        {!isCutscenePlaying && (
          <RestIndicator
            effect={restingEffect}
            playerX={playerPos.x}
            playerY={playerPos.y}
            gridOffset={effectiveGridOffset}
            tileSize={effectiveTileSize}
            characterScale={currentMap?.characterScale ?? 1.0}
          />
        )}
      </div>

      {/* Ambient sky clouds - slow-drifting decorative clouds for background-image rooms */}
      {currentMap?.ambientClouds && currentMap.ambientClouds.length > 0 && (
        <AmbientClouds clouds={currentMap.ambientClouds} />
      )}

      <HomeScreenCard active={!worldPromptsBlocked} height={viewportSize.height} />

      {/* VFX Renderer - magic effects for potions and spells */}
      <VFXRenderer
        activeEffects={activeVFX}
        cameraX={cameraX}
        cameraY={cameraY}
        onEffectComplete={removeVFX}
      />

      {/* Hide UI elements during dialogue, books, minigames, or cutscenes */}
      {!activeNPC && !isAnyBookOpen && !ui.miniGame && !isCutscenePlaying && (
        <>
          <HUD
            tier={touchLayout.tier}
            compact={isTouchDevice}
            mapName={currentMap?.name ?? 'Loading...'}
            selectedItemId={selectedItemSlot !== null ? inventoryItems[selectedItemSlot]?.id : null}
            selectedItemQuantity={
              selectedItemSlot !== null ? inventoryItems[selectedItemSlot]?.quantity : undefined
            }
          />

          {/* Quick Slot Bar - Always visible at bottom center */}
          <QuickSlotBar
            idle={touchIdle}
            touchLayout={touchLayout}
            isTouchDevice={isTouchDevice}
            items={quickSlotItems}
            selectedSlot={selectedItemSlot}
            onSlotClick={setSelectedItemSlot}
            onSlotContextMenu={handleQuickSlotContextMenu}
          />
        </>
      )}

      {/* Bookshelf - visible during books so player can switch between them, hidden during minigames/cutscenes */}
      {!activeNPC && !ui.miniGame && !isCutscenePlaying && (!isTouchDevice || ui.bookshelf) && (
        <Bookshelf
          isTouchDevice={isTouchDevice}
          magicBookUnlocked={magicManager.isMagicBookUnlocked()}
          cameraOwned={cameraOwned}
          onClose={bookshelfActions.close}
          onRecipeBookOpen={bookshelfActions.openRecipeBook}
          onMagicBookOpen={bookshelfActions.openMagicBook}
          onJournalOpen={bookshelfActions.openJournal}
          onPhotoAlbumOpen={bookshelfActions.openPhotoAlbum}
        />
      )}

      {/* Game UI Controls - hidden during dialogue, books, minigames, or cutscenes */}
      {!activeNPC && !isAnyBookOpen && !ui.miniGame && !isCutscenePlaying && (
        <GameUIControls
          compact={isCompactMode}
          onOpenChat={
            isInWorld && isChatActive && !isAnyOverlayOpen ? startComposingChat : undefined
          }
          onOpenBooks={uiControlActions.openBooks}
          onOpenEmotes={toggleEmoteWheel}
          showHelpBrowser={ui.helpBrowser}
          onToggleHelpBrowser={uiControlActions.toggleHelpBrowser}
          onOpenAccount={uiControlActions.openAccount}
          showCollisionBoxes={showCollisionBoxes}
          onToggleCollisionBoxes={uiControlActions.toggleCollisionBoxes}
          onToggleInventory={uiControlActions.toggleInventory}
          isTouchDevice={isTouchDevice}
        />
      )}

      {/* Multiplayer: who else is here, and the emote picker.
          Both are gated on the world actually being on screen — an emote picker
          floating over the black loading screen looks broken. */}
      {isInWorld && !isAnyOverlayOpen && (
        <PresenceIndicator
          count={remotePlayerCount}
          names={remotePlayerNames}
          compact={isTouchDevice || isCompactMode}
        />
      )}
      {isInWorld && isChatActive && !isAnyOverlayOpen && (
        <ChatPanel
          onSend={handleSendChat}
          isComposing={isComposingChat}
          onStartComposing={startComposingChat}
          onStopComposing={stopComposingChat}
          compact={isCompactMode}
        />
      )}
      {isInWorld && showEmoteWheel && (
        <EmoteWheel onSelect={sendEmote} onClose={closeEmoteWheel} compact={isCompactMode} />
      )}
      {/* Watching a friend fight. Not gated on isAnyOverlayOpen: if *we* are in
          a fight of our own the controller already hides it, and being in the
          inventory is no reason to stop following theirs. */}
      {isInWorld && spectatedBattle && (
        <BattleSpectator battle={spectatedBattle.battle} onCheer={() => joinIn(cheer)} />
      )}

      {/* Touch controls - hidden when any modal is open or cutscene playing */}
      {isTouchDevice && !isUIActive && !isCutscenePlaying && (
        <TouchControls
          idle={touchIdle}
          onDirectionPress={touchControls.handleDirectionPress}
          onDirectionRelease={touchControls.handleDirectionRelease}
          tier={touchLayout.tier}
        />
      )}
      <VillageNews
        key={villageNews.uid ?? 'offline'}
        news={villageNews}
        blocked={!isInWorld || isUIActive || !!activeChainPopup || radialMenuVisible}
        onJournal={() => openUI('journal')}
      />
      <PinnedQuest
        blocked={
          !isInWorld ||
          isUIActive ||
          !!activeChainPopup ||
          radialMenuVisible ||
          activityInvitationVisible ||
          saveReminder.showing ||
          villageNews.showing
        }
        onJournal={() => openUI('journal')}
      />
      {saveReminder.showing &&
        isInWorld &&
        !isUIActive &&
        !activeChainPopup &&
        !radialMenuVisible && (
          <SaveReminder
            signInAgain={saveReminder.signInAgain}
            onOpenAccount={() => {
              saveReminder.dismiss();
              uiControlActions.openAccount();
            }}
            onLater={saveReminder.dismiss}
          />
        )}
      <ActivityInvitation
        onVisibilityChange={setActivityInvitationVisible}
        mapId={currentMapId}
        playerPosition={playerPosRef}
        blocked={
          !isInWorld ||
          isUIActive ||
          !!activeChainPopup ||
          radialMenuVisible ||
          saveReminder.showing ||
          villageNews.showing
        }
        onTalk={setActiveNPC}
        onSki={() => {
          if (
            !canSkiHere(mapManager.getCurrentMapId() ?? '', TimeManager.getCurrentTime().season) ||
            inventoryManager.getQuantity('tool_skis') < 1
          )
            return;
          openUI('miniGame', {
            activeMiniGameId: 'skiing',
            miniGameTriggerData: { triggerType: 'inventory', itemId: 'tool_skis' },
          });
        }}
      />

      {activeNPC && !isCutscenePlaying && (
        <UnifiedDialogueBox
          npc={npcManager.getNPCById(activeNPC)!}
          playerSprite={getPortraitSprite(
            gameState.getSelectedCharacter() || DEFAULT_CHARACTER,
            Direction.Down,
            isFairyForm
          )}
          onClose={() => {
            if (giftReactionContext) setGiftReactionContext(null);
            setActiveNPC(null);
          }}
          onNodeChange={handleDialogueAction}
          onSendToBed={() => {
            setActiveNPC(null);
            handleMapTransition('home_upstairs', { x: 5, y: 5 });
            showToast('Sent to bed without supper!', 'warning');
          }}
          initialNodeId={
            giftReactionContext && giftReactionContext.npcId === activeNPC
              ? giftReactionContext.dialogueNodeId || `gift_${giftReactionContext.reaction}`
              : 'greeting'
          }
        />
      )}
      {activeChainPopup && (
        <EventChainPopup
          chainId={activeChainPopup.chainId}
          stageText={activeChainPopup.stageText}
          choices={activeChainPopup.choices}
          onChoice={handleChainChoice}
          onDismiss={dismissChainPopup}
        />
      )}
      {ui.devTools && (
        <Suspense fallback={null}>
          <DevTools
            onClose={() => {
              debugLog('App', 'Closing DevTools');
              closeUI('devTools');
            }}
            onFarmUpdate={() => {
              debugLog('App', 'Farm update triggered from DevTools');
              // EventBus handles re-renders via FARM_PLOT_CHANGED events
              eventBus.emit(GameEvent.FARM_PLOT_CHANGED, {});
            }}
            isFairyForm={isFairyForm}
            onFairyFormToggle={(active) => {
              debugLog('App', `Fairy form ${active ? 'activated' : 'deactivated'}`);
              // Update game state
              gameState.setFairyForm(active);
              // Update local state
              setFairyForm(active);
              // Apply/remove tiny size effect when fairy form changes
              if (active) {
                // Fairy form: set to tiny size (tier -3)
                setPlayerSizeTier(-3 as SizeTier);
                setPlayerScale(0.25); // Tiny scale
                showToast('Transformed into a fairy! You are now Tiny.', 'info');
              } else {
                // Reset to normal size when fairy form ends
                setPlayerSizeTier(0 as SizeTier);
                setPlayerScale(1.0);
                showToast('Returned to normal form.', 'info');
              }
            }}
            onOpenMiniGame={(miniGameId, triggerData) => {
              closeUI('devTools');
              openUI('miniGame', {
                activeMiniGameId: miniGameId,
                miniGameTriggerData: triggerData,
              });
            }}
          />
        </Suspense>
      )}
      {import.meta.env.DEV && ui.spriteEditor && (
        <SpriteMetadataEditor
          onClose={() => closeUI('spriteEditor')}
          onApply={() => setRenderVersion((v) => v + 1)} // Trigger re-render when sprite metadata changes
        />
      )}
      {import.meta.env.DEV && ui.vfxTestPanel && (
        <VFXTestPanel
          isOpen={ui.vfxTestPanel}
          onClose={() => closeUI('vfxTestPanel')}
          onTriggerVFX={triggerVFX}
          playerPosition={playerPos}
        />
      )}
      {ui.helpBrowser && (
        <HelpBrowser
          initialTab={helpInitialTab}
          onOpenEmotes={
            isTouchDevice
              ? () => {
                  closeUI('helpBrowser');
                  setShowEmoteWheel(true);
                }
              : undefined
          }
          onReload={
            isTouchDevice
              ? () => {
                  gameState.flushSave();
                  window.location.reload();
                }
              : undefined
          }
          onResetPosition={() => {
            if (isTouchDevice && currentMap) {
              const safe = mapManager.findUnoccupiedPosition(
                currentMap.id,
                currentMap.spawnPoint,
                (pos) => !constrainShopFloor || !isOutsideMobileShopFloor(pos)
              );
              if (safe) {
                cancelClickToMove();
                teleportPlayer(safe);
                gameState.updatePlayerLocation(
                  currentMap.id,
                  safe,
                  gameState.getPlayerLocation().seed
                );
                gameState.flushSave();
                showToast('Moved to a clear place.', 'success');
              } else showToast('No clear place found. Please try again in a moment.', 'info');
            } else touchControls.handleResetPress();
            closeUI('helpBrowser');
          }}
          onTakePhoto={
            selectedItemSlot !== null && inventoryItems[selectedItemSlot]?.id === 'camera'
              ? () => {
                  touchControls.handlePhotoPress();
                  closeUI('helpBrowser');
                }
              : undefined
          }
          cameraZoom={{
            value: zoom,
            min: zoomLimits.minZoom,
            max: maxCameraZoom,
            fittedRoom: isBackgroundImageRoom && !isMobileInteriorCamera,
            interiorCamera: isMobileInteriorCamera,
            mobile: isTouchDevice,
            onChange: setZoomLevel,
          }}
          onClose={() => closeUI('helpBrowser')}
          onOpenCharacterSelect={() => openUI('characterCreator')}
        />
      )}
      {ui.inventory && (
        <Inventory
          isOpen={ui.inventory}
          onClose={() => closeUI('inventory')}
          items={inventoryItems}
          onReorder={handleInventoryReorder}
          selectedSlot={selectedItemSlot}
          isMagicUnlocked={gameState.isMagicBookUnlocked()}
          photoCount={photoCount}
          onPhotoDoubleClick={(photo) => setViewingPhoto(photo)}
          // Left-click/tap only ever selects. Everything that consumes, places or
          // deletes an item lives behind right-click / long-press, because a stray
          // click used to drink a potion outright.
          onItemClick={(_item, slotIndex) => setSelectedItemSlot(slotIndex)}
          onItemContextMenu={openItemActionMenu}
        />
      )}
      {ui.miniGame && ui.context.activeMiniGameId && (
        <MiniGameHost
          key={ui.context.miniGameTriggerData?.extra?.skiingRunKey as string | undefined}
          activeMiniGameId={ui.context.activeMiniGameId}
          triggerData={ui.context.miniGameTriggerData}
          playerPosition={playerPos}
          currentMapId={currentMap?.id ?? 'unknown'}
          onClose={(result) => {
            const miniGameId = ui.context.activeMiniGameId;
            closeUI('miniGame');
            if (miniGameId === 'skiing' && result?.skiingDestination) {
              const { depth, crashed } = result.skiingDestination;
              // RANDOM_FOREST increments once, uses the shared daily seed, and validates spawn.
              const destination = crashed ? 1 : Math.max(1, Math.min(30, depth));
              gameState.setForestDepth(destination - 1);
              handleMapTransition('RANDOM_FOREST', { x: 3, y: 15 });
              if (result.skiingDestination.retry) {
                openUI('miniGame', {
                  activeMiniGameId: 'skiing',
                  miniGameTriggerData: {
                    triggerType: 'inventory',
                    itemId: 'tool_skis',
                    extra: { skiingRunKey: crypto.randomUUID() },
                  },
                });
              }
            }
            // Winning "Test of Wits" plays Mordecai's Strength Trial intro cutscene,
            // which transitions the player into the Strength Trial itself on "Next"
            // (see data/cutscenes/wizardTrials.ts's onComplete).
            if (miniGameId === 'sliding-crate-puzzle' && result?.success) {
              startWizardTrialsStrength();
              cutsceneManager.triggerManualCutscene('wizard_trials_strength_intro', {
                mapId: currentMap?.id ?? 'wizard_trials',
                position: playerPos,
              });
            }
            // Winning "Test of Agility" sends the player on to the Test of Patience;
            // crashing casts them back to the Wizard Trials antechamber instead.
            if (miniGameId === 'test-of-agility' && !result?.agilityPractice) {
              if (result?.success) {
                startWizardTrialsPatience();
                const spawn = mapManager.getMap('test_of_patience')?.spawnPoint ?? { x: 4, y: 10 };
                handleMapTransition('test_of_patience', spawn);
              } else {
                const spawn = mapManager.getMap('wizard_trials')?.spawnPoint ?? { x: 3, y: 7 };
                handleMapTransition('wizard_trials', spawn);
              }
            }
            // Post-combat cleanup for hostile NPCs
            const isCombat = miniGameId?.startsWith('combat-encounter') ?? false;
            if (isCombat && !combatNpcIdRef.current) {
              // The one branch that turns a won fight into "nothing happened":
              // the screen closed but nobody told us which NPC it was about.
              // It was silent for months (see tests/hostileConfront.test.ts).
              console.warn(
                '[Combat] Combat screen closed with no fight registered — cleanup skipped'
              );
              reportMessageOnce('Combat screen closed with no fight registered', 'combat', {
                miniGameId,
                success: !!result?.success,
                mapId: mapManager.getCurrentMapId(),
              });
            }
            if (combatNpcIdRef.current) {
              const npcId = combatNpcIdRef.current;
              combatNpcIdRef.current = null;
              const battleMapId = mapManager.getCurrentMapId();
              debugLog(
                'Combat',
                `Fight with ${npcId} ended: ${result ? (result.success ? 'won' : 'lost/fled') : 'closed without result'} on ${battleMapId}`
              );
              if (result?.success) {
                // Goblin victory: reveal a lava entrance near where the goblin stood
                let entrance: { x: number; y: number } | undefined;
                if (npcId.startsWith('goblin_depth_')) {
                  const goblin = npcManager.getNPCById(npcId); // read position BEFORE removal
                  if (!goblin || !battleMapId) {
                    // Beaten, but not here to despawn — nothing below can run.
                    reportMessageOnce('Beaten goblin is not on the current map', 'combat', {
                      npcId,
                      mapId: battleMapId,
                      npcMapId: npcManager.getCurrentMapId(),
                    });
                  } else {
                    const chosen = chooseLavaEntranceTile(
                      goblin.position,
                      battleMapId,
                      npcId,
                      playerPosRef.current
                    );
                    if (!chosen) {
                      // Boxed in by rock: the player has won and gets no way down.
                      reportMessageOnce(
                        'No clear tile near beaten goblin for the lava passage',
                        'combat',
                        {
                          npcId,
                          mapId: battleMapId,
                          ...getTileCoords(goblin.position),
                        }
                      );
                    } else if (openLavaEntranceAt(battleMapId, chosen)) {
                      entrance = chosen;
                      showToast('A passage to the lava caverns has been revealed!', 'info');
                    } else {
                      debugLog('Combat', `Lava passage on ${battleMapId} was already open`);
                    }
                  }
                }

                // Tell everyone else in the cave. This is the *only* victory
                // record published for the fight (the combat screen publishes
                // rounds, never the outcome) precisely so it can carry the
                // chosen tile — a spectator picking its own would put a second
                // entrance in the same cave.
                eventBus.emit(GameEvent.BATTLE_PROGRESSED, {
                  npcId,
                  enemyName: npcManager.getNPCById(npcId)?.name ?? 'the enemy',
                  phase: 'won',
                  round: 0,
                  hitsRemaining: 0,
                  hitsTotal: 1,
                  stamina: Math.round(gameState.getStamina()),
                  line: '',
                  ...(entrance ? { entrance } : {}),
                });

                // Victory: despawn the hostile NPC
                npcManager.removeDynamicNPC(npcId);
                recordBeaten(npcId, battleMapId);
              } else {
                // Defeat/fled: unfreeze so it can resume after cooldown
                npcManager.unfreezeNPC(npcId);
              }
            }
          }}
          showToast={showToast}
        />
      )}
      {ui.miniGameConfirm && ui.context.pendingMiniGameId && ui.context.pendingMiniGameMessage && (
        <ConfirmMiniGameModal
          message={ui.context.pendingMiniGameMessage}
          onCancel={() => closeUI('miniGameConfirm')}
          onConfirm={() => {
            const { pendingMiniGameId, pendingMiniGameTriggerData } = ui.context;
            closeUI('miniGameConfirm');
            if (pendingMiniGameId && pendingMiniGameTriggerData) {
              miniGameManager.consumeStartRequirements(pendingMiniGameId);
              openUI('miniGame', {
                activeMiniGameId: pendingMiniGameId,
                miniGameTriggerData: pendingMiniGameTriggerData,
              });
            }
          }}
        />
      )}
      {/* The cauldron: where potions get made (the magic book is the recipe manual).
          Both are thin UIs over MagicManager — the SSoT for recipes, mastery and levels. */}
      {ui.brewingUI && (
        <BrewingInterface isOpen={ui.brewingUI} onClose={() => closeUI('brewingUI')} />
      )}
      {ui.giftModal && ui.context.giftTargetNpcId && (
        <GiftModal
          npcId={ui.context.giftTargetNpcId}
          onClose={() => {
            closeUI('giftModal');
          }}
          onGiftGiven={(result: GiftResult) => {
            // Close the gift modal first
            closeUI('giftModal');

            // Set up gift reaction dialogue context
            setGiftReactionContext({
              npcId: ui.context.giftTargetNpcId!,
              reaction: result.reaction,
              dialogueNodeId: result.dialogueNodeId,
            });

            // Open dialogue with the NPC showing their reaction
            setActiveNPC(ui.context.giftTargetNpcId!);
          }}
        />
      )}
      {/* Mutually exclusive with the NPC branch above: one modal, two targets,
          and a stale context field must never put both on screen at once. */}
      {ui.giftModal && !ui.context.giftTargetNpcId && ui.context.giftTargetPlayerUid && (
        <GiftModal
          playerTarget={{
            uid: ui.context.giftTargetPlayerUid,
            name: ui.context.giftTargetPlayerName ?? 'Traveller',
          }}
          onClose={() => closeUI('giftModal')}
          onGiftGiven={(result: GiftResult) => {
            // No reaction dialogue for a player gift — the other player's own
            // client announces the arrival. The giver just gets the receipt.
            closeUI('giftModal');
            showToast(result.message, 'success');
          }}
          onShowToast={showToast}
        />
      )}
      {ui.travelStops && (
        <TravelStops by={travelBy} onTravel={travelTo} onClose={closeTravelStops} />
      )}

      {ui.basketModal && (
        <BasketModal
          onClose={() => closeUI('basketModal')}
          onResult={(message, success) => showToast(message, success ? 'success' : 'warning')}
        />
      )}
      {ui.harvestFeastModal && (
        <HarvestFeastModal
          onClose={() => closeUI('harvestFeastModal')}
          onResult={(message, success) => showToast(message, success ? 'success' : 'warning')}
        />
      )}
      {/* ── Yule Celebration Overlays ── */}
      <YuleTimer isActive={isYuleCelebrationActive} />
      {isYuleBlackout && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: '#000',
            opacity: yuleBlackoutOpacity,
            transition: 'opacity 1.5s ease',
            zIndex: Z_FULL_SCREEN_EFFECT,
            pointerEvents: 'none',
          }}
        />
      )}

      {ui.glamourModal && (
        <GlamourModal
          onClose={() => {
            closeUI('glamourModal');
          }}
          onDisguiseSelected={(npcId: string, npcName: string) => {
            // Close the modal
            closeUI('glamourModal');

            // Consume the glamour potion
            inventoryManager.removeItem('potion_glamour', 1);

            // Play magic sound and show toast
            audioManager.playSfx('sfx_magic_transition');
            showToast(`You now appear as ${npcName}!`, 'success');

            // Trigger sparkle VFX
            triggerVFX('sparkle', playerPos);
          }}
        />
      )}
      {ui.shopUI && (
        <ShopUI
          isOpen={ui.shopUI}
          shopId={ui.context.activeShopId ?? 'shop'}
          onClose={() => closeUI('shopUI')}
          playerGold={gameState.getGold()}
          playerInventory={gameState.getState().inventory.items}
          onTransaction={(newGold, newInventory) => {
            debugLog('App', 'onTransaction called:', {
              newGold,
              newInventoryLength: newInventory.length,
            });

            // Calculate gold change
            const currentGold = gameState.getGold();
            const goldDifference = newGold - currentGold;

            debugLog('App', 'Gold change:', { currentGold, newGold, goldDifference });

            if (goldDifference > 0) {
              gameState.addGold(goldDifference);
              debugLog('App', 'Added gold:', goldDifference);
            } else if (goldDifference < 0) {
              gameState.spendGold(Math.abs(goldDifference));
              debugLog('App', 'Spent gold:', Math.abs(goldDifference));
            }

            // Update InventoryManager with new inventory (triggers EventBus INVENTORY_CHANGED)
            // Preserve current slot order for items that remain after shop transaction
            const currentTools = gameState.getState().inventory.tools;
            const currentSlotOrder = inventoryManager.getSlotOrder();
            inventoryManager.loadInventory(newInventory, currentTools, currentSlotOrder);
            debugLog('App', 'Updated InventoryManager with new inventory');

            // Save to GameState using CharacterData API
            const updatedSlotOrder = inventoryManager.getSlotOrder();
            characterData.saveInventory(newInventory, currentTools, updatedSlotOrder);
            debugLog('App', 'Saved inventory to GameState');
          }}
        />
      )}
      {ui.furnitureCatalogueUI && (
        <FurnitureCatalogueUI
          isOpen={ui.furnitureCatalogueUI}
          onClose={() => closeUI('furnitureCatalogueUI')}
          playerGold={gameState.getGold()}
          playerInventory={gameState.getState().inventory.items}
          onTransaction={(newGold, newInventory) => {
            const currentGold = gameState.getGold();
            const goldDifference = newGold - currentGold;
            if (goldDifference > 0) {
              gameState.addGold(goldDifference);
            } else if (goldDifference < 0) {
              gameState.spendGold(Math.abs(goldDifference));
            }
            const currentTools = gameState.getState().inventory.tools;
            const currentSlotOrder = inventoryManager.getSlotOrder();
            inventoryManager.loadInventory(newInventory, currentTools, currentSlotOrder);
            const updatedSlotOrder = inventoryManager.getSlotOrder();
            characterData.saveInventory(newInventory, currentTools, updatedSlotOrder);
            openUI('inventory');
          }}
        />
      )}
      {ui.recipeBook && (
        <CottageBook
          isOpen={ui.recipeBook}
          onClose={() => closeUI('recipeBook')}
          theme="cooking"
          playerPosition={playerPos}
          currentMapId={currentMap.id}
          nearbyNPCs={(() => {
            // Get NPCs within 2 tiles of player
            const range = 2;
            return allNPCs
              .filter((npc) => {
                const dx = Math.abs(npc.position.x - playerPos.x);
                const dy = Math.abs(npc.position.y - playerPos.y);
                return dx <= range && dy <= range;
              })
              .map((npc) => npc.id);
          })()}
          onItemPlaced={() => {
            // GameState emits PLACED_ITEMS_CHANGED event when items are placed
          }}
        />
      )}
      {ui.magicBook && (
        <CottageBook isOpen={ui.magicBook} onClose={() => closeUI('magicBook')} theme="magic" />
      )}
      {ui.journal && (
        <CottageBook isOpen={ui.journal} onClose={() => closeUI('journal')} theme="journal" />
      )}
      {ui.photoAlbum && (
        <CottageBook
          isOpen={ui.photoAlbum}
          onClose={() => closeUI('photoAlbum')}
          theme="photoAlbum"
        />
      )}
      {/* Photo viewer — opens when double-clicking a photo in inventory */}
      {viewingPhoto && (
        <PhotoViewer
          photo={viewingPhoto}
          onClose={() => setViewingPhoto(null)}
          onRename={(newName) => {
            inventoryManager.updatePhotoName(viewingPhoto.id, newName);
            setViewingPhoto((prev) => (prev ? { ...prev, photoName: newName } : prev));
          }}
          onSendToAlbum={() => {
            // The album is shared, so the photo goes in with a name against it.
            photoAlbumManager.addToAlbum(
              viewingPhoto,
              gameState.getSelectedCharacter()?.name ?? 'Someone'
            );
            inventoryManager.removePhotoById(viewingPhoto.id);
            setViewingPhoto(null);
            showToast('Photo sent to album!', 'success');
          }}
          onDelete={() => {
            inventoryManager.removePhotoById(viewingPhoto.id);
            setViewingPhoto(null);
            showToast('Photo deleted.', 'info');
          }}
        />
      )}
      {/* Camera viewfinder overlay — visible when camera is equipped and inventory is closed */}
      <CameraOverlay
        isOpen={
          selectedItemSlot !== null &&
          inventoryItems[selectedItemSlot]?.id === 'camera' &&
          !ui.inventory &&
          !activeNPC
        }
        onTakePhoto={handleTakePhoto}
        photoCount={photoCount}
      />
      {/* Loading cutscene overlay (game content renders underneath for PixiJS to init) */}
      {isLoadingCutscene && isCutscenePlaying && (
        <>
          <CutscenePlayer onComplete={handleLoadingCutsceneComplete} />
          <div
            className={`fixed bottom-0 left-0 right-0 h-1 bg-white/10 ${zClass(Z_CUTSCENE_PROGRESS)}`}
          >
            <div
              className="h-full bg-amber-600/50 transition-all duration-300 ease-out"
              style={{ width: `${loadingProgress * 100}%` }}
            />
          </div>
        </>
      )}
      {/* Loading cutscene done, world not ready yet — progress only. There is no
          "Enter Game" button any more: the effect above enters by itself as soon
          as isGameReady flips, so the player's single Play click is the only one
          they need. While the title screen is still up this sits behind it and
          simply hides the half-built world. */}
      {isLoadingCutscene && !isCutscenePlaying && (
        <div
          className={`fixed inset-0 bg-black ${zClass(Z_LOADING)} flex flex-col items-center justify-center gap-6`}
        >
          <div className="w-48 h-1 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-600/50 transition-all duration-300 ease-out"
              style={{ width: `${loadingProgress * 100}%` }}
            />
          </div>
        </div>
      )}
      {changingMap && !isLoadingCutscene && !isCutscenePlaying && (
        <div
          className={`fixed inset-0 bg-black text-white grid place-items-center ${zClass(Z_LOADING)}`}
        >
          <span role="status">Loading…</span>
        </div>
      )}
      {/* Normal gameplay cutscenes (not loading screen) */}
      {!isLoadingCutscene && isCutscenePlaying && (
        <CutscenePlayer onComplete={handleCutsceneComplete} />
      )}

      {/* Destination marker for click-to-move */}
      {clickToMoveDestination && !isCutscenePlaying && (
        <DestinationMarker
          position={clickToMoveDestination}
          cameraX={cameraX}
          cameraY={cameraY}
          isNPCTarget={clickToMoveTargetNPC !== null}
        />
      )}

      {/* Radial menu for multiple interaction options */}
      {radialMenuVisible && !isCutscenePlaying && (
        <RadialMenu
          position={radialMenuPosition}
          options={radialMenuOptions}
          openedByTouch={radialMenuOpenedByTouch}
          onClose={() => setRadialMenuVisible(false)}
        />
      )}

      {/* Item action menu — opened by right-click (desktop) or long-press (touch).
          Options are built in utils/inventoryActions.ts; this only renders them. */}
      {inventoryRadialMenu && (
        <RadialMenu
          position={inventoryRadialMenu.position}
          openedByTouch={isTouchDevice}
          zIndex={Z_INVENTORY_RADIAL_MENU}
          options={buildInventoryActions({
            item: inventoryRadialMenu.item,
            slotIndex: inventoryRadialMenu.slotIndex,
            isConfirmingDelete: inventoryRadialMenu.mode === 'confirmDelete',
            handIcon: iconAssets.hand,
            onSelectSlot: (slotIndex) => {
              setSelectedItemSlot(slotIndex);
              setInventoryRadialMenu(null);
            },
            onEat: (item) => {
              handleFoodEat(item);
              setInventoryRadialMenu(null);
            },
            onDrink: (itemId) => {
              handlePotionUse(itemId);
              setInventoryRadialMenu(null);
            },
            onBeginPlacement: (slotIndex) => {
              setSelectedItemSlot(slotIndex);
              closeUI('inventory');
              setInventoryRadialMenu(null);
            },
            onApplyWallpaper: (item, def) => {
              const targetMapId = def.targetMapId!;
              gameState.applyWallpaper(targetMapId, item.id);
              inventoryManager.removeItem(item.id, 1);
              eventBus.emit(GameEvent.WALLPAPER_APPLIED, {
                mapId: targetMapId,
                wallpaperId: item.id,
              });
              showToast(`${def.displayName} applied to your bedroom!`, 'success');
              closeUI('inventory');
              setInventoryRadialMenu(null);
            },
            onOpenFurnitureCatalogue: () => {
              closeUI('inventory');
              openUI('furnitureCatalogueUI');
              setInventoryRadialMenu(null);
            },
            onGoSkiing: () => {
              setInventoryRadialMenu(null);
              const skiMapId = mapManager.getCurrentMapId() ?? '';
              if (!canSkiHere(skiMapId, TimeManager.getCurrentTime().season)) {
                showToast('To go skiing, you need to be in the forest at winter', 'warning');
                return;
              }
              closeUI('inventory');
              openUI('miniGame', {
                activeMiniGameId: 'skiing',
                miniGameTriggerData: { triggerType: 'inventory', itemId: 'tool_skis' },
              });
            },
            onWearOutfit: handleWearOutfit,
            isWearingOutfit:
              gameState.getSelectedCharacter()?.outfit ===
              getItem(inventoryRadialMenu.item.id)?.outfitId,
            onDeleteOne: (itemId) => {
              inventoryManager.removeItem(itemId, 1);
              setInventoryRadialMenu(null);
            },
            onAskDeleteConfirmation: () =>
              setInventoryRadialMenu({ ...inventoryRadialMenu, mode: 'confirmDelete' }),
            onCancelDeleteConfirmation: () =>
              setInventoryRadialMenu({ ...inventoryRadialMenu, mode: undefined }),
            onShowToast: showToast,
            onCloseInventory: () => {
              closeUI('inventory');
              setInventoryRadialMenu(null);
            },
          })}
          onClose={() => setInventoryRadialMenu(null)}
        />
      )}

      {/* Toast notifications for user feedback, just above the quick slot bar */}
      {!isCutscenePlaying && (
        <Toast
          messages={toastMessages}
          onDismiss={dismissToast}
          isTouchDevice={isTouchDevice}
          touchLayout={touchLayout}
        />
      )}

      {/* Character creator overlay (mid-game, via settings button) */}
      {ui.characterCreator && <CharacterCreator onComplete={handleCharacterCreated} />}

      {!showSplashScreen && needsLandscape && !isAnyOverlayOpen && !isComposingChat && (
        <PortraitPlayPrompt
          onOpenAccount={() => {
            setHelpInitialTab('account');
            openUI('helpBrowser');
          }}
          onOpenHelp={() => {
            setHelpInitialTab('settings');
            openUI('helpBrowser');
          }}
        />
      )}
      {splashOverlay}
      {saveConflict}
    </div>
  );
};

export default App;
