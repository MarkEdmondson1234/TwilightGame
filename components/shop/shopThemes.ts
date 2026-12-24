import { dialogueSpriteAssets, npcAssets } from '../../assets';
import { MR_BERNARDS_SHOP_ID, NIGELS_SHOP_ID } from '../../data/shopIds';
import { MAGIC_SHOP_ID } from '../../maps/magicShopId';

export interface ShopTheme {
  title: string;
  /** Whoever is behind the counter */
  keeper: string;
  /** The square of that drawing to show: head and shoulders, as fractions of it */
  crop: { x: number; y: number; size: number };
  /** Tints the wall behind the shelves */
  wall: string;
}

const GENERAL_STORE: ShopTheme = {
  title: 'General Store',
  keeper: npcAssets.shopkeeper_fox_portrait,
  crop: { x: 0.26, y: 0.18, size: 0.32 },
  wall: '#5d6b4d',
};

const THEMES: Record<string, ShopTheme> = {
  mushras_shop: {
    title: "Mushra's Shop",
    keeper: dialogueSpriteAssets.mushra.smile,
    crop: { x: 0.21, y: 0.05, size: 0.48 },
    wall: '#8a4f55',
  },
  seaSide: {
    title: "Shella's Food Truck",
    keeper: dialogueSpriteAssets.shella.default,
    crop: { x: 0.3, y: 0.17, size: 0.36 },
    wall: '#2f7f80',
  },
  [NIGELS_SHOP_ID]: {
    title: "Nigel's Tools",
    keeper: npcAssets.nigel_portrait,
    crop: { x: 0.27, y: 0.14, size: 0.42 },
    wall: '#57505f',
  },
  [MR_BERNARDS_SHOP_ID]: {
    title: "Mr Bernards' Pack",
    keeper: npcAssets.mr_bernards,
    crop: { x: 0.29, y: 0.04, size: 0.42 },
    wall: '#6d5a3c',
  },
  [MAGIC_SHOP_ID]: {
    title: 'Magic Shop',
    keeper: npcAssets.goddess_of_eyes_open,
    crop: { x: 0.25, y: 0.1, size: 0.5 },
    wall: '#5b4a86',
  },
};

export const getShopTheme = (shopId: string): ShopTheme => THEMES[shopId] ?? GENERAL_STORE;
