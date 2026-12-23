import { useTouchDevice } from '../hooks/useTouchDevice';
import MobileMenuShell from './MobileMenuShell';
import '../src/styles/mobileMenus.css';
/**
 * ShopUI - Dual-grid inventory interface for buying and selling items
 * Features:
 * - Side-by-side shop and player inventories
 * - Drag-and-drop between inventories (buy/sell)
 * - Quantity slider for multi-item transactions
 * - Seasonal inventory filtering
 * - Touch support for iPad
 */

import { Z_SHOP, Z_SHOP_CONFIRM, zClass } from '../zIndex';

import React, { useState, useEffect, useCallback } from 'react';
import { shopManager } from '../utils/ShopManager';
import { type ShopItem } from '../data/shopInventory';
import { MAGIC_SHOP_ID } from '../maps/magicShopId';
import { NIGELS_SHOP_ID } from '../data/shopIds';
import { getItem, type ItemDefinition, ItemCategory } from '../data/items';
import { magicManager } from '../utils/MagicManager';
import { TimeManager } from '../utils/TimeManager';
import ItemTooltip, { type TooltipContent } from './ItemTooltip';
import { FALLBACK_ITEM_ICON } from '../utils/iconMap';
import { audioManager } from '../utils/AudioManager';
import { decorationManager } from '../utils/DecorationManager';
import { useLongPress } from '../hooks/useLongPress';

/** Item IDs whose display image is per-instance (stored in DecorationManager). */
const CUSTOM_IMAGE_ITEMS = new Set([
  'decoration_wreath_rustic',
  'decoration_wreath_fine',
  'decoration_wreath_magnificent',
]);

/**
 * Get the display image for an item, checking DecorationManager for per-instance
 * custom decorations (e.g. crafted wreaths) before falling back to the item definition.
 */
function getPlayerItemImage(itemId: string, itemDef: ItemDefinition): string | undefined {
  if (CUSTOM_IMAGE_ITEMS.has(itemId)) {
    const decorations = decorationManager.getDecorationsForItem(itemId);
    if (decorations.length > 0) {
      return decorations[0].imageUrl;
    }
  }
  return itemDef.image;
}

interface ShopUIProps {
  isOpen: boolean;
  shopId?: string;
  onClose: () => void;
  playerGold: number;
  playerInventory: { itemId: string; quantity: number; uses?: number; masteryLevel?: number }[];
  onTransaction: (
    newGold: number,
    newInventory: { itemId: string; quantity: number; uses?: number; masteryLevel?: number }[]
  ) => void;
}

const ShopUI: React.FC<ShopUIProps> = ({
  isOpen,
  shopId = 'shop',
  onClose,
  playerGold,
  playerInventory,
  onTransaction,
}) => {
  const isTouchDevice = useTouchDevice();
  const [tradeTab, setTradeTab] = useState<'buy' | 'sell'>('buy');
  const MenuBoundary = isTouchDevice ? MobileMenuShell : 'div';
  // Long-press is right-click on touch: it opens the quantity picker. One hook covers
  // both grids — the slot the finger went down on is recorded at touchstart, since the
  // hold fires from a timer with no event to read it from.
  const shopPressRef = React.useRef<{
    itemId: string;
    fromShop: boolean;
    maxQuantity: number;
  } | null>(null);
  const shopLongPress = useLongPress(() => {
    const target = shopPressRef.current;
    if (!target) return;
    handleSlotContextMenu(target.itemId, target.fromShop, target.maxQuantity);
  });

  const isMushrasShop = shopId === 'mushras_shop';
  const isShellaShop = shopId === 'seaSide';
  const isMagicShop = shopId === MAGIC_SHOP_ID;
  const theme = shopId === NIGELS_SHOP_ID
    ? {
        title: "Nigel's Tools",
        container: 'bg-gradient-to-b from-stone-900 to-red-950 border-4 border-red-900',
        titleColor: 'text-red-200',
        stockHeader: 'text-red-300',
        filterActive: 'bg-red-500 text-red-950',
        filterInactive: 'bg-red-900/50 text-red-300 border border-red-700 hover:bg-red-800/60',
      }
    : isMagicShop
    ? {
        title: 'Magic Shop',
        container: 'bg-gradient-to-b from-indigo-950 to-violet-950 border-4 border-violet-700',
        titleColor: 'text-violet-200',
        stockHeader: 'text-violet-300',
        filterActive: 'bg-violet-500 text-violet-950',
        filterInactive:
          'bg-violet-900/50 text-violet-300 border border-violet-700 hover:bg-violet-800/60',
      }
    : isMushrasShop
    ? {
        title: "Mushra's Shop",
        container: 'bg-gradient-to-b from-rose-950 to-rose-900 border-4 border-rose-800',
        titleColor: 'text-rose-200',
        stockHeader: 'text-rose-300',
        filterActive: 'bg-rose-500 text-rose-950',
        filterInactive: 'bg-rose-900/50 text-rose-300 border border-rose-700 hover:bg-rose-800/60',
      }
    : isShellaShop
      ? {
          title: "Shella's Food Truck",
          container: 'bg-gradient-to-b from-teal-900 to-teal-950 border-4 border-orange-500',
          titleColor: 'text-orange-200',
          stockHeader: 'text-teal-300',
          filterActive: 'bg-orange-500 text-orange-950',
          filterInactive:
            'bg-teal-900/50 text-teal-300 border border-teal-700 hover:bg-teal-800/60',
        }
      : {
          title: 'General Store',
          container: 'bg-gradient-to-b from-slate-800 to-slate-900 border-4 border-slate-600',
          titleColor: 'text-amber-200',
          stockHeader: 'text-emerald-300',
          filterActive: 'bg-emerald-500 text-emerald-950',
          filterInactive:
            'bg-emerald-900/50 text-emerald-300 border border-emerald-700 hover:bg-emerald-800/60',
        };
  const [shopInventory, setShopInventory] = useState<ShopItem[]>([]);

  type ShopFilter = 'all' | 'ingredients' | 'farming' | 'seeds' | 'materials' | 'magical';
  const [shopFilter, setShopFilter] = useState<ShopFilter>('all');
  const [playerFilter, setPlayerFilter] = useState<ShopFilter>('all');
  const [selectedQuantity, setSelectedQuantity] = useState<number>(1);
  const [showQuantityStepper, setShowQuantityStepper] = useState<boolean>(false);
  const [pendingTransaction, setPendingTransaction] = useState<{
    itemId: string;
    fromShop: boolean;
    maxQuantity: number;
  } | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(
    null
  );

  const handleClose = useCallback(() => {
    audioManager.playSfx('sfx_cash_register');
    onClose();
  }, [onClose]);

  // Load shop inventory (filtered by season) for the correct shop
  useEffect(() => {
    if (isOpen) {
      const inventory = shopManager.getInventoryForShop(shopId);
      setShopInventory(inventory);
    }
  }, [isOpen, shopId]);

  // Close handler (ESC key)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        handleClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleClose]);

  // Auto-hide feedback after 3 seconds
  useEffect(() => {
    if (feedback) {
      const timeout = setTimeout(() => setFeedback(null), 3000);
      return () => clearTimeout(timeout);
    }
  }, [feedback]);

  if (!isOpen) return null;

  const currentTime = TimeManager.getCurrentTime();

  /**
   * Start a trade: single items execute immediately; multi-item stacks open the stepper.
   */
  const initiateTrade = (itemId: string, fromShop: boolean, maxQuantity: number) => {
    // If only 1 item, execute immediately
    if (maxQuantity === 1 && !isTouchDevice) {
      executeTransaction(itemId, 1, fromShop);
      return;
    }

    // Open the quantity stepper for multi-item stacks
    setPendingTransaction({ itemId, fromShop, maxQuantity });
    setSelectedQuantity(1);
    setShowQuantityStepper(true);
  };

  /**
   * Left-click a slot: open the trade. Single-stock items buy one immediately;
   * stacks open the item preview + quantity picker.
   *
   * This is the confirmation step on purpose: the picker shows what you are
   * buying and lets you choose how many before any money moves. A previous
   * experiment made left-click buy one instantly (quantity moved to right-click
   * / long-press) — it was reverted because silently spending gold on a single
   * click skipped exactly that "what am I buying, how many" moment.
   */
  const handleSlotClick = (itemId: string, fromShop: boolean, maxQuantity: number) => {
    if (maxQuantity < 1) return;
    initiateTrade(itemId, fromShop, maxQuantity);
  };

  /** Right-click / long-press a slot: choose how many. */
  const handleSlotContextMenu = (itemId: string, fromShop: boolean, maxQuantity: number) => {
    if (maxQuantity < 1) return;
    initiateTrade(itemId, fromShop, maxQuantity);
  };

  /**
   * Execute buy or sell transaction
   */
  const executeTransaction = (itemId: string, quantity: number, isBuying: boolean) => {
    if (isBuying) {
      // Buy from shop
      const result = shopManager.executeBuyTransaction(
        itemId,
        quantity,
        playerGold,
        playerInventory,
        shopId
      );

      if (result) {
        onTransaction(result.gold, result.inventory);
        setFeedback({ message: result.result.message, type: 'success' });
      } else {
        const validation = shopManager.validateBuyTransaction(
          itemId,
          quantity,
          playerGold,
          playerInventory,
          shopId
        );
        setFeedback({ message: validation.message, type: 'error' });
      }
    } else {
      // Sell to shop
      const result = shopManager.executeSellTransaction(
        itemId,
        quantity,
        playerGold,
        playerInventory
      );

      if (result) {
        onTransaction(result.gold, result.inventory);
        setFeedback({ message: result.result.message, type: 'success' });
      } else {
        const validation = shopManager.validateSellTransaction(itemId, quantity, playerInventory);
        setFeedback({ message: validation.message, type: 'error' });
      }
    }

    setShowQuantityStepper(false);
    setPendingTransaction(null);
  };

  /**
   * Confirm quantity selection and execute transaction
   */
  const confirmQuantity = () => {
    if (!pendingTransaction) return;

    executeTransaction(pendingTransaction.itemId, selectedQuantity, pendingTransaction.fromShop);
  };

  /**
   * Cancel quantity selection
   */
  const cancelQuantity = () => {
    setShowQuantityStepper(false);
    setPendingTransaction(null);
    setSelectedQuantity(1);
  };

  /**
   * Render shop item slot
   */
  const renderShopSlot = (shopItem: ShopItem) => {
    const itemDef = getItem(shopItem.itemId);
    if (!itemDef) return null;

    const canAfford = playerGold >= shopItem.buyPrice;

    // Tooltip content
    const tooltipContent: TooltipContent = {
      name: itemDef.displayName,
      description: itemDef.description,
      image: itemDef.image,
      additionalInfo: canAfford
        ? `Buy: ${shopItem.buyPrice}g`
        : `Buy: ${shopItem.buyPrice}g (cannot afford)`,
    };

    return (
      <ItemTooltip key={shopItem.itemId} content={tooltipContent}>
        <button
          aria-label={itemDef.displayName}
          onClick={() => {
            if (shopLongPress.consumeTap()) return;
            handleSlotClick(
              shopItem.itemId,
              true,
              shopManager.getMaxBuyQuantity(shopItem.itemId, playerGold, shopId)
            );
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            handleSlotContextMenu(
              shopItem.itemId,
              true,
              shopManager.getMaxBuyQuantity(shopItem.itemId, playerGold, shopId)
            );
          }}
          onTouchStart={(e) => {
            shopPressRef.current = {
              itemId: shopItem.itemId,
              fromShop: true,
              maxQuantity: shopManager.getMaxBuyQuantity(shopItem.itemId, playerGold, shopId),
            };
            shopLongPress.handlers.onTouchStart(e);
          }}
          onTouchMove={shopLongPress.handlers.onTouchMove}
          onTouchEnd={shopLongPress.handlers.onTouchEnd}
          onTouchCancel={shopLongPress.handlers.onTouchCancel}
          className={`
            no-touch-callout
            relative aspect-square rounded-lg border-2 transition-all
            ${
              canAfford
                ? 'bg-emerald-900/40 border-emerald-600 hover:bg-emerald-800/60 cursor-pointer'
                : 'bg-gray-900/40 border-gray-600 cursor-not-allowed opacity-50'
            }
          `}
          disabled={!canAfford}
        >
          {/* Item Image/Icon */}
          <div className="absolute inset-0 flex items-center justify-center p-2">
            {itemDef.image ? (
              <img
                src={itemDef.image}
                alt={itemDef.displayName}
                className="max-w-full max-h-full object-contain"
              />
            ) : itemDef.icon ? (
              <span className="text-3xl">{itemDef.icon}</span>
            ) : (
              <img
                src={FALLBACK_ITEM_ICON}
                alt="Unknown item"
                className="max-w-full max-h-full object-contain"
              />
            )}
          </div>

          {/* Price Tag */}
          <div className="absolute bottom-0 right-0 bg-yellow-600/90 text-white text-xs font-bold px-1.5 py-0.5 rounded-tl-lg rounded-br-lg">
            {shopItem.buyPrice}g
          </div>
        </button>
      </ItemTooltip>
    );
  };

  /**
   * Render player inventory slot
   */
  const renderPlayerSlot = (
    inventoryItem: {
      itemId: string;
      quantity: number;
      uses?: number;
      masteryLevel?: number;
    } | null,
    index: number
  ) => {
    if (!inventoryItem) {
      // Empty slot
      return (
        <div
          key={`empty-${index}`}
          className="relative aspect-square rounded-lg border-2 bg-amber-950/40 border-amber-700"
        />
      );
    }

    const itemDef = getItem(inventoryItem.itemId);
    if (!itemDef) return null;

    const sellPrice = shopManager.getItemSellPrice(inventoryItem.itemId, playerInventory);

    // Add mastery info if applicable
    let additionalInfo = `Sell: ${sellPrice || 0}g each`;
    if (inventoryItem.masteryLevel !== undefined && inventoryItem.masteryLevel >= 1) {
      const multiplier =
        inventoryItem.masteryLevel >= 3
          ? '2.0x'
          : inventoryItem.masteryLevel === 2
            ? '1.5x'
            : '1.2x';
      additionalInfo += ` (${multiplier} mastery)`;
    }

    // Per-instance image (e.g. crafted wreaths have unique canvas captures)
    const itemImage = getPlayerItemImage(inventoryItem.itemId, itemDef);

    // Tooltip content
    const tooltipContent: TooltipContent = {
      name: itemDef.displayName,
      description: itemDef.description,
      image: itemImage,
      quantity: inventoryItem.quantity,
      additionalInfo,
    };

    return (
      <ItemTooltip key={inventoryItem.itemId} content={tooltipContent}>
        <button
          onClick={() => {
            if (shopLongPress.consumeTap()) return;
            handleSlotClick(inventoryItem.itemId, false, inventoryItem.quantity);
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            handleSlotContextMenu(inventoryItem.itemId, false, inventoryItem.quantity);
          }}
          onTouchStart={(e) => {
            shopPressRef.current = {
              itemId: inventoryItem.itemId,
              fromShop: false,
              maxQuantity: inventoryItem.quantity,
            };
            shopLongPress.handlers.onTouchStart(e);
          }}
          onTouchMove={shopLongPress.handlers.onTouchMove}
          onTouchEnd={shopLongPress.handlers.onTouchEnd}
          onTouchCancel={shopLongPress.handlers.onTouchCancel}
          className="no-touch-callout relative aspect-square rounded-lg border-2 bg-amber-900/40 border-amber-600 hover:bg-amber-800/60 cursor-pointer transition-all"
        >
          {/* Item Image/Icon */}
          <div className="absolute inset-0 flex items-center justify-center p-2">
            {itemImage ? (
              <img
                src={itemImage}
                alt={itemDef.displayName}
                className="max-w-full max-h-full object-contain"
              />
            ) : itemDef.icon ? (
              <span className="text-3xl">{itemDef.icon}</span>
            ) : (
              <img
                src={FALLBACK_ITEM_ICON}
                alt="Unknown item"
                className="max-w-full max-h-full object-contain"
              />
            )}
          </div>

          {/* Quantity Badge */}
          {inventoryItem.quantity > 1 && (
            <div className="absolute bottom-0 right-0 bg-black/80 text-white text-xs font-bold px-1.5 py-0.5 rounded-tl-lg rounded-br-lg min-w-[20px] text-center">
              {inventoryItem.quantity}
            </div>
          )}
        </button>
      </ItemTooltip>
    );
  };

  // Filter data
  const isMagicUnlocked = magicManager.isMagicBookUnlocked();

  const SHOP_FILTER_CATEGORIES: Record<ShopFilter, ItemCategory[]> = {
    all: [],
    ingredients: [ItemCategory.INGREDIENT, ItemCategory.FOOD, ItemCategory.CROP],
    farming: [ItemCategory.CROP, ItemCategory.SEED, ItemCategory.TOOL],
    seeds: [ItemCategory.SEED],
    materials: [
      ItemCategory.MATERIAL,
      ItemCategory.MISC,
      ItemCategory.DECORATION,
      ItemCategory.FURNITURE,
    ],
    magical: [ItemCategory.MAGICAL_INGREDIENT, ItemCategory.POTION],
  };

  const shopFilterTabs: { id: ShopFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'ingredients', label: 'Ingredients' },
    { id: 'farming', label: 'Farming' },
    { id: 'seeds', label: 'Seeds' },
    { id: 'materials', label: 'Materials' },
    ...(isMagicUnlocked ? [{ id: 'magical' as ShopFilter, label: 'Magical' }] : []),
  ];

  const filteredShopInventory =
    shopFilter === 'all'
      ? shopInventory
      : shopInventory.filter((shopItem) => {
          const cat = getItem(shopItem.itemId)?.category;
          return cat !== undefined && SHOP_FILTER_CATEGORIES[shopFilter].includes(cat);
        });

  const filteredPlayerInventory =
    playerFilter === 'all'
      ? playerInventory
      : playerInventory.filter((item) => {
          const cat = getItem(item.itemId)?.category;
          return cat !== undefined && SHOP_FILTER_CATEGORIES[playerFilter].includes(cat);
        });

  // Create slots for player inventory (dynamic unlimited capacity)
  const COLS = 6;
  const MIN_ROWS = 6; // Minimum 6 rows for shop display
  const BUFFER_ROWS = 1; // Show one extra empty row after last item

  const usedSlots = filteredPlayerInventory.length;
  const requiredRows = Math.ceil(usedSlots / COLS) + BUFFER_ROWS;
  const totalRows = Math.max(MIN_ROWS, requiredRows);
  const displaySlots = totalRows * COLS;

  const playerSlots: ({ itemId: string; quantity: number } | null)[] =
    Array(displaySlots).fill(null);
  filteredPlayerInventory.forEach((item, index) => {
    if (index < displaySlots) {
      playerSlots[index] = item;
    }
  });

  return (
    <>
      {/* Main Shop UI */}
      <MenuBoundary
        className={`fixed inset-0 bg-black/80 flex items-center justify-center ${zClass(Z_SHOP)} pointer-events-auto`}
        onClick={handleClose}
      >
        <div
          data-mobile-menu={isTouchDevice ? 'shop' : undefined}
          role="dialog"
          aria-label={theme.title}
          className={`${theme.container} rounded-lg p-6 max-w-6xl w-full max-h-[90vh] flex flex-col`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header with Gold Display and Close Button */}
          <div className="menu-header flex justify-between items-center mb-4">
            <h2 className={`text-3xl font-bold ${theme.titleColor}`}>{theme.title}</h2>
            {isTouchDevice && (
              <div className="trade-tabs menu-filters flex gap-2" role="tablist" aria-label="Trade">
                <button
                  role="tab"
                  aria-selected={tradeTab === 'buy'}
                  onClick={() => setTradeTab('buy')}
                  className={tradeTab === 'buy' ? theme.filterActive : theme.filterInactive}
                >
                  Buy
                </button>
                <button
                  role="tab"
                  aria-selected={tradeTab === 'sell'}
                  onClick={() => setTradeTab('sell')}
                  className={tradeTab === 'sell' ? theme.filterActive : theme.filterInactive}
                >
                  Sell
                </button>
              </div>
            )}

            <div className="flex items-center gap-4">
              {/* Prominent Gold Display */}
              <div className="shop-gold bg-gradient-to-br from-yellow-600 to-yellow-800 border-4 border-yellow-500 rounded-lg px-6 py-3 shadow-lg">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">💰</span>
                  <span
                    className="text-3xl font-bold text-yellow-100"
                    style={{ textShadow: '2px 2px 4px rgba(0,0,0,0.8)' }}
                  >
                    {playerGold}g
                  </span>
                </div>
              </div>
              {/* Close Button */}
              <button
                aria-label="Close shop"
                onClick={handleClose}
                className="w-10 h-10 bg-red-600 hover:bg-red-500 text-white text-2xl font-bold rounded-full transition-colors"
              >
                ×
              </button>
            </div>
          </div>

          {/* Feedback Message */}
          {feedback && (
            <div
              className={`mb-4 p-3 rounded-lg border-2 ${
                feedback.type === 'success'
                  ? 'bg-green-900/60 border-green-500 text-green-200'
                  : 'bg-red-900/60 border-red-500 text-red-200'
              }`}
            >
              {feedback.message}
            </div>
          )}

          {/* Season and Time Info */}
          <div className="shop-season mb-3 text-sm text-slate-400">
            <span className="text-cyan-300 font-bold">
              {currentTime.season} {currentTime.day}
            </span>
            {' • '}
            <span>Seasonal items available</span>
          </div>

          {/* Dual Grid Layout */}
          <div className="shop-panels flex-1 grid grid-cols-2 gap-6 overflow-hidden">
            {/* Shop Inventory (Left) */}
            <div className="shop-panel flex flex-col" hidden={isTouchDevice && tradeTab !== 'buy'}>
              <h3 className={`text-xl font-bold ${theme.stockHeader} mb-2`}>Shop Stock</h3>
              {/* Shop Category Filter */}
              <div className="menu-filters flex flex-wrap gap-1 mb-2">
                {shopFilterTabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setShopFilter(tab.id)}
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold transition-colors ${
                      shopFilter === tab.id ? theme.filterActive : theme.filterInactive
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="menu-scroll flex-1 overflow-y-auto pr-2 max-h-[500px] shop-scrollbar">
                <div className="menu-item-grid grid grid-cols-6 gap-2">
                  {filteredShopInventory.map((shopItem) => renderShopSlot(shopItem))}
                </div>
              </div>
              <div className="shop-hint mt-2 text-xs text-slate-400">
                {isTouchDevice
                  ? 'Tap an item to review your purchase •'
                  : 'Click to buy • hold or right-click to choose how many •'}{' '}
                {filteredShopInventory.length}
                {shopFilter !== 'all' ? ` / ${shopInventory.length}` : ''} items available
              </div>
            </div>

            {/* Player Inventory (Right) */}
            <div className="shop-panel flex flex-col" hidden={isTouchDevice && tradeTab !== 'sell'}>
              <h3 className="text-xl font-bold text-amber-300 mb-2">Your Inventory</h3>
              {/* Player Inventory Category Filter */}
              <div className="menu-filters flex flex-wrap gap-1 mb-2">
                {shopFilterTabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setPlayerFilter(tab.id)}
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold transition-colors ${
                      playerFilter === tab.id
                        ? 'bg-amber-500 text-amber-950'
                        : 'bg-amber-900/50 text-amber-300 border border-amber-700 hover:bg-amber-800/60'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="menu-scroll flex-1 overflow-y-auto pr-2 max-h-[500px] player-inventory-scrollbar">
                <div className="menu-item-grid grid grid-cols-6 gap-2">
                  {playerSlots.map((item, index) => renderPlayerSlot(item, index))}
                </div>
              </div>
              <div className="shop-hint mt-2 text-xs text-slate-400">
                {isTouchDevice
                  ? 'Tap an item to review your sale •'
                  : 'Click to sell • hold or right-click to choose how many •'}{' '}
                {playerInventory.length} items
              </div>
            </div>
          </div>
        </div>
      </MenuBoundary>

      {/* Quantity Stepper Modal */}
      {showQuantityStepper && pendingTransaction && (
        <MenuBoundary
          className={`fixed inset-0 bg-black/90 flex items-center justify-center ${zClass(Z_SHOP_CONFIRM)} pointer-events-auto`}
        >
          <div
            data-mobile-menu={isTouchDevice ? 'quantity' : undefined}
            role="dialog"
            aria-label="Confirm trade"
            className="bg-gradient-to-b from-slate-700 to-slate-800 border-4 border-slate-500 rounded-lg p-6 max-w-md w-full"
          >
            <h3 className="text-2xl font-bold text-white mb-4">
              {pendingTransaction.fromShop ? 'Buy' : 'Sell'} How Many?
            </h3>

            {/* Item Preview */}
            {(() => {
              const itemDef = getItem(pendingTransaction.itemId);
              if (!itemDef) return null;

              return (
                <div className="mb-6 flex items-center gap-4 bg-slate-900/60 p-4 rounded-lg border-2 border-slate-600">
                  {itemDef.image && (
                    <img
                      src={itemDef.image}
                      alt={itemDef.displayName}
                      className="w-16 h-16 object-contain"
                    />
                  )}
                  <div>
                    <p className="text-lg font-bold text-amber-200">{itemDef.displayName}</p>
                    <p className="text-sm text-slate-400">Max: {pendingTransaction.maxQuantity}</p>
                    {isTouchDevice && (
                      <p className="text-sm text-slate-200">{itemDef.description}</p>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Quantity Stepper */}
            <div className="mb-6">
              <div className="flex justify-between items-center mb-2">
                <label className="text-sm font-bold text-slate-300">Quantity:</label>
                <span className="text-xs text-slate-400">
                  Max: {pendingTransaction.maxQuantity}
                </span>
              </div>
              <div className="flex items-center justify-center gap-4">
                <button
                  onClick={() => setSelectedQuantity((q) => Math.max(1, q - 1))}
                  disabled={selectedQuantity <= 1}
                  className="w-12 h-12 bg-slate-600 hover:bg-slate-500 disabled:bg-slate-800 disabled:text-slate-600 disabled:cursor-not-allowed text-white text-2xl font-bold rounded-full transition-colors"
                >
                  −
                </button>
                <span className="text-2xl font-bold text-yellow-300 w-12 text-center">
                  {selectedQuantity}
                </span>
                <button
                  onClick={() =>
                    setSelectedQuantity((q) => Math.min(pendingTransaction.maxQuantity, q + 1))
                  }
                  disabled={selectedQuantity >= pendingTransaction.maxQuantity}
                  className="w-12 h-12 bg-slate-600 hover:bg-slate-500 disabled:bg-slate-800 disabled:text-slate-600 disabled:cursor-not-allowed text-white text-2xl font-bold rounded-full transition-colors"
                >
                  +
                </button>
              </div>
            </div>

            {/* Total Cost/Earnings */}
            {(() => {
              const itemDef = getItem(pendingTransaction.itemId);
              if (!itemDef) return null;

              const price = pendingTransaction.fromShop
                ? shopInventory.find((si) => si.itemId === pendingTransaction.itemId)?.buyPrice || 0
                : shopManager.getItemSellPrice(pendingTransaction.itemId, playerInventory) || 0;

              const total = price * selectedQuantity;

              return (
                <div
                  className={`trade-total mb-6 p-4 rounded-lg border-2 ${
                    pendingTransaction.fromShop
                      ? 'bg-red-900/40 border-red-500'
                      : 'bg-green-900/40 border-green-500'
                  }`}
                >
                  <p className="text-lg font-bold text-white">
                    {pendingTransaction.fromShop ? 'Total Cost:' : 'Total Earnings:'}
                    <span className="ml-2 text-2xl text-yellow-300">{total}g</span>
                  </p>
                </div>
              );
            })()}

            {/* Action Buttons */}
            <div className="menu-actions">
              {isTouchDevice && (
                <p className="mb-2 text-lg font-bold text-yellow-200">
                  {pendingTransaction.fromShop ? 'Total cost' : 'Total earnings'}:{' '}
                  {selectedQuantity *
                    (pendingTransaction.fromShop
                      ? (shopInventory.find((item) => item.itemId === pendingTransaction.itemId)
                          ?.buyPrice ?? 0)
                      : (shopManager.getItemSellPrice(pendingTransaction.itemId, playerInventory) ??
                        0))}
                  g
                </p>
              )}
              <div className="flex gap-3">
                <button
                  onClick={confirmQuantity}
                  className="flex-1 bg-green-600 hover:bg-green-500 text-white font-bold py-3 px-6 rounded-lg transition-colors text-lg"
                >
                  Confirm
                </button>
                <button
                  onClick={cancelQuantity}
                  className="flex-1 bg-gray-600 hover:bg-gray-500 text-white font-bold py-3 px-6 rounded-lg transition-colors text-lg"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </MenuBoundary>
      )}
    </>
  );
};

export default ShopUI;
