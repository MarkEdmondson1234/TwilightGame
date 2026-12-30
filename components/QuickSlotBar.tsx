import React from 'react';
import { Z_HUD, zClass } from '../zIndex';
import { idleControlStyle } from '../hooks/useTouchIdle';
import { useLongPress } from '../hooks/useLongPress';
import {
  QUICK_BAR_RIGHT_PX,
  TOUCH_BOTTOM_GAP_PX,
  getTouchLayout,
  quickBarLeft,
  tinyQuickBar,
  type TouchLayout,
} from '../utils/touchLayout';

/** The bar draws from the first nine inventory slots. */
export const QUICK_SLOT_COUNT = 9;
/** Largest slot, in CSS px. On narrow touch screens slots shrink below this to fit. */
export const QUICK_SLOT_MAX_PX = 48;
/** Gap between slots on touch, where every pixel of width counts. */
const QUICK_SLOT_TOUCH_GAP_PX = 4;

export interface InventoryItem {
  id: string;
  name: string;
  icon: string;
  quantity: number;
}

interface QuickSlotBarProps {
  isTouchDevice?: boolean;
  idle?: boolean;
  /** Touch: where the D-pad is, so the bar starts just clear of it. */
  touchLayout?: TouchLayout;
  items: InventoryItem[]; // First 9 items from inventory
  selectedSlot: number | null; // Currently selected slot (0-8)
  onSlotClick: (slotIndex: number) => void; // Select slot for equipment/use
  /**
   * Right-click on desktop, long-press on touch: open the item's action menu — the same
   * one the inventory grid opens, since these are the same slots.
   *
   * Without this the bar is the one place an item is visible but cannot be acted on, so
   * eating an apple meant opening the inventory to reach a slot already on screen.
   */
  onSlotContextMenu?: (slotIndex: number, at: { clientX: number; clientY: number }) => void;
}

/**
 * QuickSlotBar - HUD bar for the first nine inventory slots
 * Positioned at bottom center of screen (like MMO action bars)
 * Display-only (no drag-drop) - organization happens in Inventory modal
 */
const QuickSlotBar: React.FC<QuickSlotBarProps> = ({
  isTouchDevice = false,
  idle = false,
  touchLayout = getTouchLayout(Infinity),
  items,
  selectedSlot,
  onSlotClick,
  onSlotContextMenu,
}) => {
  // One hook for the bar: the slot the finger went down on is recorded at touchstart,
  // because the hold fires from a timer with no event to read it from.
  const pressSlotRef = React.useRef<number | null>(null);
  const onSlotContextMenuRef = React.useRef(onSlotContextMenu);
  onSlotContextMenuRef.current = onSlotContextMenu;

  const longPress = useLongPress((clientX, clientY) => {
    const slotIndex = pressSlotRef.current;
    if (slotIndex === null) return;
    onSlotContextMenuRef.current?.(slotIndex, { clientX, clientY });
  });
  const tiny = isTouchDevice && touchLayout.tier === 'tiny';
  const [expanded, setExpanded] = React.useState(false);
  const count = tiny && !expanded ? tinyQuickBar.collapsedSlots : QUICK_SLOT_COUNT;
  const indices = Array.from({ length: count }, (_, index) => index);
  // Keep the first four shortcuts stable and use the fifth for a later selection.
  if (selectedSlot !== null && selectedSlot >= count && selectedSlot < QUICK_SLOT_COUNT) {
    indices[count - 1] = selectedSlot;
  }

  return (
    <div
      data-game-ui
      data-quick-slot-bar
      aria-label="Quick slots — hold an item for actions"
      className={`fixed ${isTouchDevice ? '' : 'left-1/2 -translate-x-1/2'} ${zClass(Z_HUD)} pointer-events-auto
        bottom-5 md:bottom-5 sm:bottom-[90px] ${isTouchDevice ? 'px-1.5 py-1.5' : 'px-2 py-2'} rounded-lg`}
      onClick={(e) => e.stopPropagation()} // Prevent clicks from passing through to game world
      style={{
        background: idle ? 'rgba(0, 0, 0, 0.12)' : 'rgba(0, 0, 0, 0.3)',
        paddingInline: tiny ? tinyQuickBar.padding : undefined,
        ...(isTouchDevice
          ? {
              bottom: `calc(${TOUCH_BOTTOM_GAP_PX}px + env(safe-area-inset-bottom, 0px))`,
              left: `calc(${quickBarLeft(touchLayout)}px + env(safe-area-inset-left, 0px))`,
              right: `calc(${QUICK_BAR_RIGHT_PX}px + env(safe-area-inset-right, 0px))`,
              transform: 'none',
            }
          : {}),
      }} // Subtle backdrop for click area
    >
      {/*
       * Touch: the visible slots share the space between the D-pad and the satchel.
       * Each column shrinks below QUICK_SLOT_MAX_PX rather than the bar scrolling
       * sideways, so every slot is always on screen (issue #157).
       */}
      <div
        className={isTouchDevice ? 'grid' : 'flex gap-2 w-max'}
        style={
          isTouchDevice
            ? {
                gridTemplateColumns: `repeat(${count}, minmax(0, ${QUICK_SLOT_MAX_PX}px))${tiny ? ` ${tinyQuickBar.toggle}px` : ''}`,
                gap: tiny ? tinyQuickBar.gap : QUICK_SLOT_TOUCH_GAP_PX,
                justifyContent: 'center',
              }
            : undefined
        }
      >
        {indices.map((index) => {
          const item = items[index] ?? null;
          const isEmpty = item === null;
          const isSelected = selectedSlot === index;

          return (
            <button
              key={index}
              aria-label={`Slot ${index + 1}: ${item?.name ?? 'Empty'}`}
              aria-pressed={isSelected}
              style={idle && !isSelected ? idleControlStyle : undefined}
              onClick={() => {
                // The click the browser synthesises after a hold is not a selection.
                if (longPress.consumeTap()) return;
                onSlotClick(index);
              }}
              onContextMenu={(e) => {
                e.preventDefault(); // suppress the browser menu whether or not we show ours
                if (isEmpty) return;
                onSlotContextMenu?.(index, { clientX: e.clientX, clientY: e.clientY });
              }}
              onTouchStart={(e) => {
                if (isEmpty || !onSlotContextMenu) return;
                pressSlotRef.current = index;
                longPress.handlers.onTouchStart(e);
              }}
              onTouchMove={longPress.handlers.onTouchMove}
              onTouchEnd={longPress.handlers.onTouchEnd}
              onTouchCancel={longPress.handlers.onTouchCancel}
              className={`
                no-touch-callout
                relative rounded-lg ${isTouchDevice && touchLayout.tier !== 'regular' ? 'transition-colors' : 'transition-all'}
                ${isTouchDevice ? 'w-full aspect-square min-w-0' : 'w-12 h-12 shrink-0'}
                ${
                  isSelected
                    ? 'border-4 border-yellow-400 bg-yellow-900/60 shadow-lg shadow-yellow-500/50'
                    : `border-2 bg-purple-900/40 border-purple-500 hover:bg-purple-800/60`
                }
                ${isEmpty ? 'opacity-50 cursor-default' : 'cursor-pointer'}
              `}
              disabled={isEmpty}
            >
              {/* Item Icon */}
              {item && (
                <>
                  {/* The icon fills the slot inside a thin inset, rather than a fixed
                      32px box that left most of the slot empty on a phone. */}
                  <div className="absolute inset-0 flex items-center justify-center p-[3px]">
                    {item.icon.startsWith('/') ||
                    item.icon.startsWith('http') ||
                    item.icon.startsWith('data:') ? (
                      <img
                        src={item.icon}
                        alt={item.name}
                        className="w-full h-full object-contain"
                        style={{ imageRendering: 'auto' }}
                      />
                    ) : (
                      <span className="text-2xl">{item.icon}</span>
                    )}
                  </div>

                  {/* Quantity Badge (only if > 1) */}
                  {item.quantity > 1 && (
                    <div className="absolute bottom-0 right-0 bg-black/80 text-white text-xs font-bold px-1 py-0.5 rounded-tl-lg rounded-br-lg min-w-[16px] text-center">
                      {item.quantity}
                    </div>
                  )}
                </>
              )}

              {/* Quick Slot Number Indicator */}
              {!isTouchDevice && (
                <div className="absolute top-0 left-0 bg-purple-600/80 text-white text-xs font-bold px-1 py-0.5 rounded-br-lg rounded-tl-lg">
                  {index + 1}
                </div>
              )}
            </button>
          );
        })}
        {tiny && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-label={expanded ? 'Show fewer quick slots' : 'Show all quick slots'}
            className="no-touch-callout rounded-lg bg-purple-900/60 text-2xl text-white"
            style={idle ? idleControlStyle : undefined}
            onClick={() => setExpanded((open) => !open)}
          >
            {expanded ? '‹' : '›'}
          </button>
        )}
      </div>
    </div>
  );
};

// Memoised: always mounted, and App commits ~10 times a second while the player walks (PERFORMANCE_MOBILE_PLAN.md §5 M10).
export default React.memo(QuickSlotBar);
