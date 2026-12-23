/**
 * Mouse Controls Hook
 * Handles mouse click and touch interactions for click-to-move and click-to-interact
 *
 * Uses refs for frequently-changing values (camera, zoom) to avoid
 * recreating event listeners on every frame during movement.
 */

import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { ViewFrame } from '../utils/viewFrame';
import { type Position } from '../types';
import { Z_HUD } from '../zIndex';
import { screenToTile } from '../utils/screenToTile';
import { createLongPressTracker } from '../utils/longPress';

export interface MouseClickInfo {
  /** World position in tile coordinates */
  worldPos: Position;
  /** Screen position in pixels */
  screenPos: { x: number; y: number };
  /** Tile coordinates (floored) */
  tilePos: { x: number; y: number };
  /** Whether this click originated from a touch tap rather than a mouse click.
   *  A fingertip is far less precise than a cursor, so touch taps get extra
   *  tolerance when resolving which tile was meant (see getAvailableInteractionsWithTouchTolerance). */
  isTouch: boolean;
}

export interface MouseControlsConfig {
  /** Reference to the game container element */
  containerRef: MutableRefObject<HTMLDivElement | null>;
  /** Current camera position (in pixels) */
  cameraX: number;
  cameraY: number;
  /** Current zoom level (CSS scale factor) */
  zoom: number;
  /** Callback when canvas is clicked */
  onCanvasClick: (clickInfo: MouseClickInfo) => void;
  /**
   * Callback when the canvas is right-clicked, or long-pressed on touch — the two
   * gestures are the same input. The browser's own context menu is suppressed over the
   * game world (but not over the HUD, where a right-click still belongs to the browser).
   */
  onContextClick?: (clickInfo: MouseClickInfo) => void;
  /** Whether to enable mouse controls (touch always enabled for click-to-move) */
  enabled: boolean;
  /** Effective tile size for background-image rooms (includes viewport + layer scale) */
  effectiveTileSize?: number;
  /** Grid offset for background-image rooms (centers grid on viewport) */
  gridOffset?: { x: number; y: number };
  /**
   * The live camera / room transform, written by the game loop every frame.
   * When given, clicks map through it instead of the camera props above, which
   * only carry React's throttled snapshot and can be a step behind the canvas
   * while the player walks.
   */
  viewFrameRef?: MutableRefObject<ViewFrame>;
}

/**
 * Check if an element is part of the touch controls UI
 * (d-pad, action buttons, etc. that should not trigger click-to-move)
 */
function isTouchControlElement(element: EventTarget | null): boolean {
  if (!element || !(element instanceof HTMLElement)) return false;

  // Check if element or any parent has touch-controls class or data attribute
  let el: HTMLElement | null = element;
  while (el) {
    if (
      el.classList.contains('touch-controls') ||
      el.dataset.touchControl === 'true' ||
      el.classList.contains('hud-element') ||
      el.classList.contains('inventory-bar') ||
      el.closest('[data-touch-control="true"]') ||
      el.closest('.touch-controls') ||
      el.closest('.hud-element') ||
      el.closest('.inventory-bar')
    ) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

/**
 * Check if the click position overlaps a UI overlay (above game world).
 *
 * Previous approach only inspected e.target's ancestor chain, which missed
 * HUD containers that use pointer-events:none (clicks fall through to the
 * canvas, so e.target is the canvas — not the HUD).
 *
 * Now uses document.elementsFromPoint to check ALL elements stacked at the
 * click position regardless of pointer-events, catching any UI layer with
 * z-index >= Z_HUD.
 */
export function isUIElement(element: EventTarget | null, clientX?: number, clientY?: number): boolean {
  // Native listeners run before React's delegated bubble handlers. Mark UI
  // explicitly, including SVG descendants, so closing a modal cannot also move.
  if (element instanceof Element && element.closest('[data-game-ui="true"]')) return true;
  if (!element || !(element instanceof HTMLElement)) return false;

  // Class-based detection on the direct target (fast path)
  if (isTouchControlElement(element)) return true;

  // If we have screen coordinates, check every element at that point
  if (clientX !== undefined && clientY !== undefined) {
    const elementsAtPoint = document.elementsFromPoint(clientX, clientY);
    for (const el of elementsAtPoint) {
      if (!(el instanceof HTMLElement)) continue;
      // Drawn over the world but not a control, such as the player's stamina bar.
      if (el.dataset.worldOverlay === 'true') continue;

      // Class-based check
      if (
        el.classList.contains('hud-element') ||
        el.classList.contains('inventory-bar') ||
        el.classList.contains('touch-controls') ||
        el.dataset.touchControl === 'true'
      ) {
        return true;
      }

      // z-index check — anything at HUD level or above is UI
      const style = window.getComputedStyle(el);
      const zIndex = parseInt(style.zIndex, 10);
      if (!isNaN(zIndex) && zIndex >= Z_HUD) {
        return true;
      }
    }
    return false;
  }

  // Fallback: walk ancestor chain (no coordinates available)
  let el: HTMLElement | null = element;
  while (el) {
    const style = window.getComputedStyle(el);
    const zIndex = parseInt(style.zIndex, 10);
    if (!isNaN(zIndex) && zIndex >= Z_HUD) {
      return true;
    }
    el = el.parentElement;
  }

  return false;
}

export function useMouseControls(config: MouseControlsConfig) {
  const {
    containerRef,
    cameraX,
    cameraY,
    zoom,
    onCanvasClick,
    onContextClick,
    enabled,
    effectiveTileSize,
    gridOffset,
    viewFrameRef,
  } = config;

  // Store frequently-changing values in refs to avoid re-creating listeners
  // every frame. Event handlers read from refs at call time.
  const cameraXRef = useRef(cameraX);
  const cameraYRef = useRef(cameraY);
  const zoomRef = useRef(zoom);
  const effectiveTileSizeRef = useRef(effectiveTileSize);
  const gridOffsetRef = useRef(gridOffset);
  const onCanvasClickRef = useRef(onCanvasClick);
  const onContextClickRef = useRef(onContextClick);

  // Track when the container DOM element becomes available.
  // On first render the game shows "Loading map..." so the container div
  // doesn't exist yet. This state flips to true once the ref is populated,
  // causing the useEffect to re-run and attach event listeners.
  const [containerReady, setContainerReady] = useState(!!containerRef.current);
  if (!containerReady && containerRef.current) {
    setContainerReady(true);
  }

  // Update refs on every render (cheap assignment, no effect re-run)
  cameraXRef.current = cameraX;
  cameraYRef.current = cameraY;
  zoomRef.current = zoom;
  effectiveTileSizeRef.current = effectiveTileSize;
  gridOffsetRef.current = gridOffset;
  onCanvasClickRef.current = onCanvasClick;
  onContextClickRef.current = onContextClick;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    /**
     * Convert screen coordinates to click info using refs for latest values
     */
    const createClickInfo = (
      screenX: number,
      screenY: number,
      clientX: number,
      clientY: number,
      isTouch: boolean
    ): MouseClickInfo => {
      const live = viewFrameRef?.current;
      const result = live
        ? screenToTile(
            screenX,
            screenY,
            zoomRef.current,
            live.cameraX,
            live.cameraY,
            live.backgroundRoom ? live.gridOffset : undefined,
            live.backgroundRoom ? live.tileSize : undefined
          )
        : screenToTile(
            screenX,
            screenY,
            zoomRef.current,
            cameraXRef.current,
            cameraYRef.current,
            gridOffsetRef.current,
            effectiveTileSizeRef.current
          );

      return {
        worldPos: { x: result.worldX, y: result.worldY },
        screenPos: { x: clientX, y: clientY },
        tilePos: { x: result.tileX, y: result.tileY },
        isTouch,
      };
    };

    /**
     * Handle mouse click (for non-touch devices)
     */
    const handleClick = (e: MouseEvent) => {
      if (!enabled) return;

      // Check if click is on a UI element (HUD, modal, etc.)
      if (isUIElement(e.target, e.clientX, e.clientY)) {
        return;
      }

      const rect = container.getBoundingClientRect();
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;

      const clickInfo = createClickInfo(screenX, screenY, e.clientX, e.clientY, false);
      onCanvasClickRef.current(clickInfo);
    };

    /**
     * Handle right-click. Used to emote at yourself; see App.tsx.
     */
    const handleContextMenu = (e: MouseEvent) => {
      if (!enabled) return;

      // The HUD has its own right-click handlers (inventory item actions), so a
      // right-click there is not ours to interpret. The browser menu is already
      // suppressed document-wide by suppressBrowserContextMenu().
      if (isUIElement(e.target, e.clientX, e.clientY)) return;

      e.preventDefault();
      if (!onContextClickRef.current) return;

      const rect = container.getBoundingClientRect();
      const clickInfo = createClickInfo(
        e.clientX - rect.left,
        e.clientY - rect.top,
        e.clientX,
        e.clientY,
        false
      );
      onContextClickRef.current(clickInfo);
    };

    /**
     * Long press is touch's right-click. It opens the same context menu, from the point
     * the finger went down on — not where it drifted to, which is why the tracker keeps
     * the origin coordinates.
     */
    const longPress = createLongPressTracker({
      onLongPress: (clientX, clientY) => {
        if (!onContextClickRef.current) return;
        const rect = container.getBoundingClientRect();
        onContextClickRef.current(
          createClickInfo(clientX - rect.left, clientY - rect.top, clientX, clientY, true)
        );
      },
    });

    let multiTouchGesture = false;
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 1) {
        multiTouchGesture = true;
        longPress.cancel();
        return;
      }
      const touch = e.touches[0];
      if (!touch) return;
      if (isUIElement(e.target, touch.clientX, touch.clientY)) return;
      longPress.start(touch.clientX, touch.clientY);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 1) {
        multiTouchGesture = true;
        longPress.cancel();
        return;
      }
      const touch = e.touches[0];
      if (!touch) return;
      longPress.move(touch.clientX, touch.clientY);
    };

    /**
     * Handle touch end (for touch devices - enables click-to-move on iPad)
     */
    const handleTouchEnd = (e: TouchEvent) => {
      if (multiTouchGesture) {
        if (e.touches.length === 0) multiTouchGesture = false;
        longPress.cancel();
        return;
      }
      // A long press already opened the context menu. The browser still delivers this
      // touchend, and without swallowing it the player would also walk to the spot they
      // just opened a menu on — the menu would appear and the ground move underneath it.
      const firedLongPress = longPress.consumeTap();
      longPress.cancel();
      if (firedLongPress) return;

      // Ignore touches on UI elements (HUD, modal, etc.)
      const touch = e.changedTouches[0];
      if (!touch) return;
      if (isUIElement(e.target, touch.clientX, touch.clientY)) {
        return;
      }

      const rect = container.getBoundingClientRect();
      const screenX = touch.clientX - rect.left;
      const screenY = touch.clientY - rect.top;

      const clickInfo = createClickInfo(screenX, screenY, touch.clientX, touch.clientY, true);
      onCanvasClickRef.current(clickInfo);
    };

    const handleTouchCancel = (e: TouchEvent) => {
      multiTouchGesture = e.touches.length > 0;
      longPress.cancel();
    };

    // Mouse click only when enabled (non-touch devices)
    if (enabled) {
      container.addEventListener('click', handleClick);
      container.addEventListener('contextmenu', handleContextMenu);
    }

    // Touch always enabled for click-to-move on iPad
    // Use passive: true to avoid blocking scroll/touch for 100-300ms on iOS.
    // Nothing here calls preventDefault — long-press suppresses its trailing tap with a
    // flag instead, precisely so these can stay passive.
    container.addEventListener('touchstart', handleTouchStart, { passive: true });
    container.addEventListener('touchmove', handleTouchMove, { passive: true });
    container.addEventListener('touchend', handleTouchEnd, { passive: true });
    container.addEventListener('touchcancel', handleTouchCancel, { passive: true });

    return () => {
      container.removeEventListener('click', handleClick);
      container.removeEventListener('contextmenu', handleContextMenu);
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
      container.removeEventListener('touchend', handleTouchEnd);
      container.removeEventListener('touchcancel', handleTouchCancel);
      longPress.cancel();
    };
    // Only depend on stable values — camera/zoom/callbacks read from refs
    // containerReady triggers re-run when the game container mounts after loading
  }, [containerRef, enabled, containerReady, viewFrameRef]);
}
