import React, { useEffect, useRef, useState } from 'react';
import { uiAssets } from '../assets';
import { EMOTES } from '../multiplayer/emotes';
import { getChatHistory, onChatHistoryChange } from '../multiplayer/chatHistory';
import { Z_HUD, Z_HUD_MENU_SHEET, zClass } from '../zIndex';
import {
  SATCHEL_RIGHT_PX,
  SATCHEL_SIZE_PX,
  TOP_MENU_BUTTON_SIZE_PX,
  TOUCH_BOTTOM_GAP_PX,
  TOUCH_TOP_BAR_TOP_PX,
  TOUCH_TOP_SIDE_PADDING_PX,
  isAggregatedHudTier,
  type TouchLayoutTier,
} from '../utils/touchLayout';

interface GameUIControlsProps {
  showHelpBrowser: boolean;
  onToggleHelpBrowser: () => void;
  onOpenAccount?: () => void;
  onOpenBooks?: () => void;
  onOpenEmotes?: () => void;
  onOpenChat?: () => void;
  showCollisionBoxes: boolean;
  onToggleCollisionBoxes: () => void;
  onToggleInventory: () => void;
  isTouchDevice: boolean;
  touchTier?: TouchLayoutTier;
}

const MENU_ICON = (
  <svg
    aria-hidden="true"
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
  >
    <path d="M4 6h16M4 12h16M4 18h16" />
  </svg>
);

/**
 * Game UI control buttons (Help, Books, Emotes, Inventory).
 *
 * On compact and tiny touch screens (<600px tall), Books, Emotes, Chat and Help
 * fold into a single 44x44px top-right Menu button that opens a compact sheet,
 * keeping the top bar clear of the centred status chip and freeing the
 * bottom-right column for the satchel alone.
 */
const GameUIControls: React.FC<GameUIControlsProps> = ({
  showHelpBrowser,
  onToggleHelpBrowser,
  onOpenAccount,
  onOpenBooks,
  onOpenEmotes,
  onOpenChat,
  showCollisionBoxes,
  onToggleCollisionBoxes,
  onToggleInventory,
  isTouchDevice,
  touchTier = 'regular',
}) => {
  const [satchelExpanded, setSatchelExpanded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hasUnreadChat, setHasUnreadChat] = useState(false);
  const aggregatedTouch = isTouchDevice && isAggregatedHudTier(touchTier);
  const latestIncomingChatId = () => {
    const history = getChatHistory();
    for (let i = history.length - 1; i >= 0; i--) {
      if (!history[i].isLocal && !history[i].isBacklog) return history[i].id;
    }
    return null;
  };
  const seenChatIdRef = useRef<string | null>(latestIncomingChatId());

  useEffect(() => {
    if (!aggregatedTouch && menuOpen) setMenuOpen(false);
  }, [aggregatedTouch, menuOpen]);

  useEffect(() => {
    if (!aggregatedTouch || !onOpenChat) {
      setHasUnreadChat(false);
      seenChatIdRef.current = latestIncomingChatId();
      return;
    }
    return onChatHistoryChange(() => {
      const newest = latestIncomingChatId();
      if (newest && newest !== seenChatIdRef.current) {
        setHasUnreadChat(true);
      }
    });
  }, [aggregatedTouch, onOpenChat]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  const chooseSheetAction = (action: () => void, marksChatRead = false) => {
    if (marksChatRead) {
      seenChatIdRef.current = latestIncomingChatId();
      setHasUnreadChat(false);
    }
    setMenuOpen(false);
    action();
  };

  const sheetButtonClass =
    'no-touch-callout pointer-events-auto min-h-11 px-3 py-1.5 rounded-xl border border-[#8b7355] bg-[#f5f0e1] hover:bg-[#efe6d0] active:bg-[#e5d8bc] text-[#5a4636] font-serif font-semibold text-sm flex items-center gap-2 text-left shadow-sm';

  return (
    <>
      {/* Top-right controls */}
      <div
        data-game-ui
        className={`absolute flex items-center gap-2 ${zClass(Z_HUD)}`}
        style={{
          top: `calc(${TOUCH_TOP_BAR_TOP_PX}px + env(safe-area-inset-top, 0px))`,
          right: `max(${TOUCH_TOP_SIDE_PADDING_PX}px, env(safe-area-inset-right))`,
        }}
      >
        {aggregatedTouch ? (
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label="Menu"
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            className="no-touch-callout relative w-11 h-11 rounded-full font-serif font-bold transition-all pointer-events-auto flex items-center justify-center"
            style={{
              background:
                menuOpen || showHelpBrowser
                  ? 'linear-gradient(to bottom, #d4a84b, #c99a3e)'
                  : 'linear-gradient(to bottom, #f5f0e1, #e8dcc8)',
              border: menuOpen || showHelpBrowser ? '3px solid #8b6914' : '3px solid #8b7355',
              color: menuOpen || showHelpBrowser ? '#fff' : '#5a4636',
              boxShadow: '0 4px 8px rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.45)',
              touchAction: 'manipulation',
            }}
          >
            {MENU_ICON}
            {hasUnreadChat && onOpenChat && (
              <span
                data-testid="menu-chat-badge"
                aria-hidden="true"
                className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-500 border border-[#5a4636] text-[10px] leading-none flex items-center justify-center text-stone-900 shadow"
              >
                💬
              </span>
            )}
          </button>
        ) : (
          <>
            {isTouchDevice && onOpenBooks && (
              <button
                onClick={onOpenBooks}
                aria-label="Books"
                title="Books"
                className="w-11 h-11 flex items-center justify-center rounded-full border border-[#8b7355] bg-[#f5f0e1] pointer-events-auto"
              >
                <img src={uiAssets.book_journal} alt="" className="w-8 h-9 object-contain" />
              </button>
            )}
            {isTouchDevice && onOpenEmotes && (
              <button
                onClick={onOpenEmotes}
                aria-label="Emotes and game icons"
                title="Emotes and game icons"
                className="w-11 h-11 flex items-center justify-center rounded-full border border-[#8b7355] bg-[#f5f0e1] pointer-events-auto"
              >
                <img src={EMOTES[1].image} alt="" className="w-9 h-9 object-contain" />
              </button>
            )}
            {!isTouchDevice && onOpenAccount && (
              <button
                onClick={onOpenAccount}
                className="min-h-12 px-3 rounded font-serif font-semibold border-2 border-[#8b7355] bg-[#f5f0e1] text-[#5a4636] pointer-events-auto"
              >
                Account
              </button>
            )}
            <button
              onClick={onToggleHelpBrowser}
              aria-label="Help and settings"
              className={`${isTouchDevice ? 'w-11 h-11' : 'w-12 h-12'} rounded-full font-serif font-bold text-xl sm:text-2xl transition-all pointer-events-auto flex items-center justify-center`}
              style={{
                background: showHelpBrowser
                  ? 'linear-gradient(to bottom, #d4a84b, #c99a3e)'
                  : 'linear-gradient(to bottom, #f5f0e1, #e8dcc8)',
                border: showHelpBrowser ? '3px solid #8b6914' : '3px solid #8b7355',
                color: showHelpBrowser ? '#fff' : '#5a4636',
                boxShadow: showHelpBrowser
                  ? '0 4px 8px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.3)'
                  : '0 4px 8px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.5)',
                transform: showHelpBrowser ? 'scale(1.1)' : 'scale(1)',
              }}
              title="Help [F1]"
            >
              {isTouchDevice ? MENU_ICON : '?'}
            </button>
          </>
        )}
      </div>

      {/* Compact/tiny top-right menu sheet */}
      {aggregatedTouch && menuOpen && (
        <div
          data-game-ui
          data-testid="hud-menu-sheet-backdrop"
          className={`fixed inset-0 pointer-events-auto ${zClass(Z_HUD_MENU_SHEET)}`}
          onClick={() => setMenuOpen(false)}
        >
          <div
            role="dialog"
            aria-label="Menu"
            onClick={(event) => event.stopPropagation()}
            className="no-touch-callout absolute grid grid-cols-2 gap-1.5 p-2 rounded-2xl border-2 border-[#8b7355] shadow-xl overflow-y-auto"
            style={{
              top: `calc(${TOUCH_TOP_BAR_TOP_PX + TOP_MENU_BUTTON_SIZE_PX + 6}px + env(safe-area-inset-top, 0px))`,
              right: `max(${TOUCH_TOP_SIDE_PADDING_PX}px, env(safe-area-inset-right))`,
              width: 'min(296px, calc(100vw - 16px))',
              maxHeight:
                'calc(100dvh - 64px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px))',
              background: 'linear-gradient(135deg, #f8f3e6, #eadcc6)',
              touchAction: 'manipulation',
            }}
          >
            {onOpenBooks && (
              <button
                type="button"
                onClick={() => chooseSheetAction(onOpenBooks)}
                className={sheetButtonClass}
              >
                <img
                  src={uiAssets.book_journal}
                  alt=""
                  className="w-6 h-6 object-contain shrink-0"
                />
                <span>Books</span>
              </button>
            )}
            {onOpenEmotes && (
              <button
                type="button"
                onClick={() => chooseSheetAction(onOpenEmotes)}
                className={sheetButtonClass}
              >
                <img src={EMOTES[1].image} alt="" className="w-6 h-6 object-contain shrink-0" />
                <span>Emotes</span>
              </button>
            )}
            {onOpenChat && (
              <button
                type="button"
                onClick={() => chooseSheetAction(onOpenChat, true)}
                className={sheetButtonClass}
              >
                <span aria-hidden="true" className="text-base leading-none shrink-0">
                  💬
                </span>
                <span className="truncate">Chat</span>
                {hasUnreadChat && (
                  <span
                    aria-hidden="true"
                    className="ml-auto w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0"
                  />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => chooseSheetAction(onToggleHelpBrowser)}
              className={sheetButtonClass}
            >
              <span aria-hidden="true" className="text-base font-bold leading-none shrink-0">
                ?
              </span>
              <span>Help &amp; settings</span>
            </button>
            {onOpenAccount && (
              <button
                type="button"
                onClick={() => chooseSheetAction(onOpenAccount)}
                className={sheetButtonClass}
              >
                <span aria-hidden="true" className="text-base leading-none shrink-0">
                  🔑
                </span>
                <span>Account</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Inventory Satchel - Responsive sizing and positioning */}
      <div
        data-game-ui
        className={`absolute right-2 ${zClass(Z_HUD)} transition-all duration-200`}
        style={{
          bottom: isTouchDevice
            ? `calc(${TOUCH_BOTTOM_GAP_PX}px + env(safe-area-inset-bottom, 0px))`
            : '64px',
          right: `max(${SATCHEL_RIGHT_PX}px, env(safe-area-inset-right))`,
          touchAction: 'manipulation',
        }}
      >
        <button
          onClick={onToggleInventory}
          onMouseEnter={() => !isTouchDevice && setSatchelExpanded(true)}
          onMouseLeave={() => setSatchelExpanded(false)}
          className="transition-transform focus:outline-none focus:ring-2 focus:ring-amber-400 rounded-lg pointer-events-auto"
          title="Inventory [I]"
        >
          <img
            src={uiAssets.satchel}
            alt="Inventory"
            className="drop-shadow-2xl block transition-all duration-200"
            style={{
              imageRendering: 'auto',
              width: isTouchDevice ? `${SATCHEL_SIZE_PX}px` : satchelExpanded ? '256px' : '85px',
              height: isTouchDevice ? `${SATCHEL_SIZE_PX}px` : satchelExpanded ? '256px' : '85px',
            }}
          />
        </button>
      </div>

      {/* Dev Toggle Buttons - Desktop only (hidden on touch devices) */}
      {!isTouchDevice && (
        <div
          className={`absolute bottom-2 right-2 ${zClass(Z_HUD)} flex flex-col sm:flex-row gap-1 sm:gap-2`}
        >
          <button
            onClick={onToggleCollisionBoxes}
            className={`px-2 sm:px-3 py-1 sm:py-2 rounded-lg border text-xs sm:text-sm font-bold transition-colors pointer-events-auto ${
              showCollisionBoxes
                ? 'bg-red-500/80 border-red-700 text-white hover:bg-red-600/80'
                : 'bg-black/50 border-slate-700 text-slate-400 hover:bg-black/70'
            }`}
            title="F3 for debug overlay"
          >
            {showCollisionBoxes ? '🔴' : '⬜'} Collision
          </button>
        </div>
      )}
    </>
  );
};

// Memoised: always mounted, and App commits ~10 times a second while the player walks (PERFORMANCE_MOBILE_PLAN.md §5 M10).
export default React.memo(GameUIControls);
