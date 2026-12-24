/**
 * ShopUI - buying from a shopkeeper and selling from your bag.
 *
 * Shelves on one side, the player's bag on the other; one at a time behind
 * Buy/Sell tabs on touch or in a narrow window. The pieces are in
 * components/shop/, the look in src/styles/shop.css, and each shop's keeper and
 * colour in components/shop/shopThemes.ts.
 */
import React, { useState, useEffect, useCallback } from 'react';
import { Z_SHOP, Z_SHOP_CONFIRM, zClass } from '../zIndex';
import { getItem, type ItemDefinition, ItemCategory } from '../data/items';
import { type ShopItem } from '../data/shopInventory';
import { uiAssets } from '../assets';
import { useTouchDevice } from '../hooks/useTouchDevice';
import { shopManager } from '../utils/ShopManager';
import { magicManager } from '../utils/MagicManager';
import { TimeManager } from '../utils/TimeManager';
import { audioManager } from '../utils/AudioManager';
import { decorationManager } from '../utils/DecorationManager';
import MobileMenuShell from './MobileMenuShell';
import PaintedPanel, { WoodenSign } from './PaintedPanel';
import GoldPurse from './shop/GoldPurse';
import ShopSlot from './shop/ShopSlot';
import TradeDialog from './shop/TradeDialog';
import { getShopTheme } from './shop/shopThemes';
import '../src/styles/shop.css';

/** Item IDs whose display image is per-instance (stored in DecorationManager). */
const CUSTOM_IMAGE_ITEMS = new Set([
  'decoration_wreath_rustic',
  'decoration_wreath_fine',
  'decoration_wreath_magnificent',
]);

/** A crafted wreath looks like the one the player made, not like the item's stock drawing. */
function getPlayerItemImage(itemId: string, itemDef: ItemDefinition): string | undefined {
  const made = CUSTOM_IMAGE_ITEMS.has(itemId)
    ? decorationManager.getDecorationsForItem(itemId)[0]
    : undefined;
  return made?.imageUrl ?? itemDef.image;
}

interface BagItem {
  itemId: string;
  quantity: number;
  uses?: number;
  masteryLevel?: number;
}

interface ShopUIProps {
  isOpen: boolean;
  /** Shop identifier — determines which inventory to show and transaction rules */
  shopId?: string;
  onClose: () => void;
  playerGold: number;
  playerInventory: BagItem[];
  onTransaction: (newGold: number, newInventory: BagItem[]) => void;
}

type ShopFilter = 'all' | 'ingredients' | 'farming' | 'seeds' | 'materials' | 'magical';
const FILTERS: { id: ShopFilter; label: string; categories: ItemCategory[] }[] = [
  { id: 'all', label: 'All', categories: [] },
  {
    id: 'ingredients',
    label: 'Ingredients',
    categories: [ItemCategory.INGREDIENT, ItemCategory.FOOD, ItemCategory.CROP],
  },
  {
    id: 'farming',
    label: 'Farming',
    categories: [ItemCategory.CROP, ItemCategory.SEED, ItemCategory.TOOL],
  },
  { id: 'seeds', label: 'Seeds', categories: [ItemCategory.SEED] },
  {
    id: 'materials',
    label: 'Materials',
    categories: [
      ItemCategory.MATERIAL,
      ItemCategory.MISC,
      ItemCategory.DECORATION,
      ItemCategory.FURNITURE,
    ],
  },
  {
    id: 'magical',
    label: 'Magical',
    categories: [ItemCategory.MAGICAL_INGREDIENT, ItemCategory.POTION],
  },
];

function matches(itemId: string, filter: ShopFilter): boolean {
  if (filter === 'all') return true;
  const category = getItem(itemId)?.category;
  const wanted = FILTERS.find((f) => f.id === filter)!.categories;
  return category !== undefined && wanted.includes(category);
}

/** Only the kinds of thing that are actually there; nothing at all if there is one kind. */
function FilterTabs({
  items,
  value,
  onChange,
}: {
  items: { itemId: string }[];
  value: ShopFilter;
  onChange: (filter: ShopFilter) => void;
}) {
  const useful = FILTERS.filter(
    ({ id }) =>
      (id !== 'magical' || magicManager.isMagicBookUnlocked()) &&
      (id === 'all' || id === value || items.some((item) => matches(item.itemId, id)))
  );
  if (useful.length <= 2 && value === 'all') return null;
  return (
    <div className="shop-filters" data-scroll-x>
      {useful.map(({ id, label }) => (
        <button key={id} aria-pressed={value === id} onClick={() => onChange(id)}>
          {label}
        </button>
      ))}
    </div>
  );
}

/** Two columns need room for a few items in each. */
const TWO_COLUMN_MIN_WIDTH = 820;
function useNarrowWindow(): boolean {
  const [narrow, setNarrow] = useState(() => window.innerWidth < TWO_COLUMN_MIN_WIDTH);
  useEffect(() => {
    const check = () => setNarrow(window.innerWidth < TWO_COLUMN_MIN_WIDTH);
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);
  return narrow;
}

const MASTERY_BONUS = ['', '1.2x', '1.5x', '2.0x'];

interface Trade {
  itemId: string;
  buying: boolean;
  max: number;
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
  const isNarrow = useNarrowWindow();
  const tabbed = isTouchDevice || isNarrow;
  const MenuBoundary = isTouchDevice ? MobileMenuShell : 'div';
  const theme = getShopTheme(shopId);

  const [tradeTab, setTradeTab] = useState<'buy' | 'sell'>('buy');
  const [shopInventory, setShopInventory] = useState<ShopItem[]>([]);
  const [shopFilter, setShopFilter] = useState<ShopFilter>('all');
  const [playerFilter, setPlayerFilter] = useState<ShopFilter>('all');
  const [trade, setTrade] = useState<Trade | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; ok: boolean } | null>(null);

  const handleClose = useCallback(() => {
    audioManager.playSfx('sfx_cash_register');
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    setShopInventory(shopManager.getInventoryForShop(shopId));
    setShopFilter('all'); // The last shop's filter may match nothing here
  }, [isOpen, shopId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) handleClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleClose]);

  useEffect(() => {
    if (!feedback) return;
    const timeout = setTimeout(() => setFeedback(null), 3000);
    return () => clearTimeout(timeout);
  }, [feedback]);

  if (!isOpen) return null;

  const executeTrade = ({ itemId, buying }: Trade, quantity: number) => {
    const result = buying
      ? shopManager.executeBuyTransaction(itemId, quantity, playerGold, playerInventory, shopId)
      : shopManager.executeSellTransaction(itemId, quantity, playerGold, playerInventory, shopId);
    if (result) {
      onTransaction(result.gold, result.inventory);
      setFeedback({ message: result.result.message, ok: true });
    } else {
      const { message } = buying
        ? shopManager.validateBuyTransaction(itemId, quantity, playerGold, playerInventory, shopId)
        : shopManager.validateSellTransaction(itemId, quantity, playerInventory, shopId);
      setFeedback({ message, ok: false });
    }
    setTrade(null);
  };

  /**
   * Every way of choosing an item opens the picker, except that with only one to
   * trade a mouse click does it at once.
   *
   * This is the confirmation step on purpose: the picker shows what you are
   * buying and lets you choose how many before any money moves. A previous
   * experiment made left-click buy one instantly (quantity moved to right-click
   * / long-press) — it was reverted because silently spending gold on a single
   * click skipped exactly that "what am I buying, how many" moment.
   */
  const startTrade = (next: Trade) => {
    if (next.max < 1) return;
    if (next.max === 1 && !isTouchDevice) executeTrade(next, 1);
    else setTrade(next);
  };

  const renderStock = ({ itemId, buyPrice }: ShopItem) => {
    const item = getItem(itemId);
    if (!item) return null;
    const canAfford = playerGold >= buyPrice;
    return (
      <ShopSlot
        key={itemId}
        item={item}
        info={`Buy: ${buyPrice}g${canAfford ? '' : ' (cannot afford)'}`}
        label={`${buyPrice}g`}
        disabled={!canAfford}
        onTrade={() =>
          startTrade({
            itemId,
            buying: true,
            max: shopManager.getMaxBuyQuantity(itemId, playerGold, shopId),
          })
        }
      />
    );
  };

  const renderBagItem = ({ itemId, quantity, masteryLevel = 0 }: BagItem, index: number) => {
    const item = getItem(itemId);
    if (!item) return null;
    const bonus = masteryLevel >= 1 ? ` (${MASTERY_BONUS[Math.min(masteryLevel, 3)]} mastery)` : '';
    return (
      <ShopSlot
        key={`${itemId}-${index}`}
        item={item}
        image={getPlayerItemImage(itemId, item)}
        info={`Sell: ${shopManager.getItemSellPrice(itemId, playerInventory, shopId) || 0}g each${bonus}`}
        label={quantity > 1 ? String(quantity) : undefined}
        quantity={quantity}
        onTrade={() => startTrade({ itemId, buying: false, max: quantity })}
      />
    );
  };

  const { season } = TimeManager.getCurrentTime();
  const stock = shopInventory.filter((item) => matches(item.itemId, shopFilter));
  const bag = playerInventory.filter((item) => matches(item.itemId, playerFilter));
  const tradeItem = trade && getItem(trade.itemId);
  const { crop } = theme;

  return (
    <>
      <MenuBoundary
        className={`fixed inset-0 shop-backdrop ${zClass(Z_SHOP)} pointer-events-auto`}
        onClick={handleClose}
      >
        <PaintedPanel
          role="dialog"
          aria-label={theme.title}
          className="shop-screen"
          data-touch={isTouchDevice || undefined}
          style={
            {
              '--shop-wall': theme.wall,
              '--shelf-art': `url("${uiAssets.panel_shelf}")`,
            } as React.CSSProperties
          }
          onClick={(e) => e.stopPropagation()}
        >
          <header className="shop-header">
            <div className="shop-keeper" aria-hidden="true">
              <img
                src={theme.keeper}
                alt=""
                style={{
                  width: `${100 / crop.size}%`,
                  left: `${(-100 * crop.x) / crop.size}%`,
                  top: `${(-100 * crop.y) / crop.size}%`,
                }}
              />
            </div>
            <WoodenSign>{theme.title}</WoodenSign>
            {tabbed && (
              <div className="shop-tabs" role="tablist" aria-label="Trade">
                {(['buy', 'sell'] as const).map((tab) => (
                  <button
                    key={tab}
                    role="tab"
                    aria-selected={tradeTab === tab}
                    onClick={() => setTradeTab(tab)}
                  >
                    {tab === 'buy' ? 'Buy' : 'Sell'}
                  </button>
                ))}
              </div>
            )}
            <GoldPurse gold={playerGold} />
            <button aria-label="Close shop" onClick={handleClose} className="shop-close">
              ×
            </button>
          </header>

          <div className="shop-panels" data-tabbed={tabbed || undefined}>
            <section className="shop-panel" hidden={tabbed && tradeTab !== 'buy'}>
              <div className="shop-panel-top">
                <h3>{season} stock</h3>
                <FilterTabs items={shopInventory} value={shopFilter} onChange={setShopFilter} />
              </div>
              <div className="shop-shelves">
                <div className="shop-grid">{stock.map(renderStock)}</div>
              </div>
            </section>

            <section className="shop-panel" hidden={tabbed && tradeTab !== 'sell'}>
              <div className="shop-panel-top">
                <h3>Your bag</h3>
                <FilterTabs
                  items={playerInventory}
                  value={playerFilter}
                  onChange={setPlayerFilter}
                />
              </div>
              <div className="shop-bag">
                {bag.length > 0 ? (
                  <div className="shop-grid">{bag.map(renderBagItem)}</div>
                ) : (
                  <p>Nothing in your bag to sell yet.</p>
                )}
              </div>
            </section>
          </div>

          {/* Over the shelves, so nothing moves when it comes and goes */}
          <p role="status" className="shop-feedback" data-ok={feedback?.ok}>
            {feedback?.message}
          </p>
        </PaintedPanel>
      </MenuBoundary>

      {trade && tradeItem && (
        <MenuBoundary
          className={`fixed inset-0 shop-backdrop ${zClass(Z_SHOP_CONFIRM)} pointer-events-auto`}
          onClick={() => setTrade(null)}
        >
          <div onClick={(e) => e.stopPropagation()} className="trade-holder">
            <TradeDialog
              item={tradeItem}
              image={trade.buying ? undefined : getPlayerItemImage(trade.itemId, tradeItem)}
              buying={trade.buying}
              price={
                (trade.buying
                  ? shopInventory.find((item) => item.itemId === trade.itemId)?.buyPrice
                  : shopManager.getItemSellPrice(trade.itemId, playerInventory, shopId)) ?? 0
              }
              max={trade.max}
              onConfirm={(quantity) => executeTrade(trade, quantity)}
              onCancel={() => setTrade(null)}
            />
          </div>
        </MenuBoundary>
      )}
    </>
  );
};

export default ShopUI;
