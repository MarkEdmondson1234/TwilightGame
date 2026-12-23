/**
 * Nigel makes better pickaxes out of ore and gold, once you own the one before.
 *
 * Both steps are plain dialogue: asking picks the reply that fits what the
 * player owns, agreeing makes it. The old pickaxe stays in the bag, because the
 * inventory never takes tools away.
 */
import type { DialogueNode } from '../../../types';
import { ORE_LEVELS } from '../../../maps/mine/themes';
import { getItem } from '../../../data/items';
import { gameState } from '../../../GameState';
import { characterData } from '../../CharacterData';
import { inventoryManager } from '../../inventoryManager';

/** Choosing this reply opens his shop — see utils/dialogueHandlers.ts */
export const NIGEL_SHOP_NODE = 'nigel_shop';
export const NIGEL_UPGRADE_NODE = 'nigel_upgrade';
const MAKE_NODE = 'nigel_upgrade_make';

export interface PickaxeUpgrade {
  from: string;
  to: string;
  gold: number;
  /** Where to look for the ore. */
  hint: string;
  materials: Array<{ itemId: string; quantity: number }>;
}

export const PICKAXE_UPGRADES: readonly PickaxeUpgrade[] = [
  {
    from: 'tool_pickaxe',
    to: 'tool_pickaxe_copper',
    gold: 150,
    hint: `Copper starts on level ${ORE_LEVELS.copper}.`,
    materials: [
      { itemId: 'copper_ore', quantity: 15 },
      { itemId: 'coal', quantity: 10 },
    ],
  },
  {
    from: 'tool_pickaxe_copper',
    to: 'tool_pickaxe_iron',
    gold: 400,
    hint: `Iron is a long way down, from level ${ORE_LEVELS.iron}.`,
    materials: [
      { itemId: 'iron_ore', quantity: 15 },
      { itemId: 'coal', quantity: 15 },
      { itemId: 'amethyst', quantity: 3 },
    ],
  },
];

const priceOf = ({ materials, gold }: PickaxeUpgrade) =>
  `${materials.map((m) => `${m.quantity} ${getItem(m.itemId)?.displayName ?? m.itemId}`).join(', ')} and ${gold} gold`;

const offerNode = ({ to }: PickaxeUpgrade) => `nigel_offer_${to}`;

const nextUpgrade = () =>
  PICKAXE_UPGRADES.find(
    ({ from, to }) => inventoryManager.hasItem(from) && !inventoryManager.hasItem(to)
  );

/** Dialogue nodes to add to Nigel's own. */
export const nigelUpgradeDialogue = (): DialogueNode[] => [
  { id: NIGEL_UPGRADE_NODE, text: 'Let me have a look at it...' },
  { id: MAKE_NODE, text: 'Mind your ears!' },
  ...PICKAXE_UPGRADES.map((upgrade) => ({
    id: offerNode(upgrade),
    text: `Ooh, that has seen some rocks! I could make you a ${getItem(upgrade.to)?.displayName} instead. I would need ${priceOf(upgrade)}. ${upgrade.hint}`,
    responses: [{ text: 'Yes, please!', nextId: MAKE_NODE }, { text: 'Not just now.' }],
  })),
  {
    id: 'nigel_upgrade_none',
    text: 'You will need a pickaxe before I can make it better! I have a lovely one right here in my wing.',
    responses: [{ text: 'Show me your tools', nextId: NIGEL_SHOP_NODE }],
  },
  {
    id: 'nigel_upgrade_short',
    text: 'Not quite enough there, I’m afraid. The deeper you dig, the better the ore. Come back when your pockets are heavier!',
  },
  {
    id: 'nigel_upgrade_done',
    text: '*Clang! Clang! Clonk!* There! Swing it gently, it bites harder than I do.',
  },
  {
    id: 'nigel_upgrade_best',
    text: 'That is the finest pickaxe I have ever made. If I made it any better it would do the digging without you.',
  },
];

/** Returns the dialogue node to show instead, or undefined if this node is not ours. */
export function handleNigelUpgrade(nodeId: string): string | undefined {
  if (nodeId !== NIGEL_UPGRADE_NODE && nodeId !== MAKE_NODE) return undefined;
  if (inventoryManager.hasItem('tool_pickaxe_iron')) return 'nigel_upgrade_best';
  const upgrade = nextUpgrade();
  if (!upgrade) return 'nigel_upgrade_none';
  if (nodeId === NIGEL_UPGRADE_NODE) return offerNode(upgrade);

  const { to, gold, materials } = upgrade;
  const enough = materials.every((m) => inventoryManager.hasItem(m.itemId, m.quantity));
  if (!enough || !gameState.spendGold(gold)) return 'nigel_upgrade_short';
  for (const { itemId, quantity } of materials) inventoryManager.removeItem(itemId, quantity);
  inventoryManager.addItem(to);
  const { items, tools } = inventoryManager.getInventoryData();
  characterData.saveInventory(items, tools);
  return 'nigel_upgrade_done';
}
