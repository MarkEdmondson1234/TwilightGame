/**
 * How the small mine creatures fight. Each has one strong habit, so a player
 * who notices it wins: a Grumblestone mostly blocks, a Toadgrump mostly charges
 * and a Shardling mostly dodges.
 */
import { COMBAT } from '../../constants';
import { npcAssets } from '../../assets';
import type { CombatantConfig } from './combatTypes';

const SMALL_FRY = {
  hitsToDefeat: COMBAT.CREATURE_HITS,
  staminaCostPerLoss: COMBAT.CREATURE_LOSS_COST,
  fleeCost: COMBAT.CREATURE_FLEE_COST,
  telegraphDurationMs: COMBAT.TELEGRAPH_MS,
};

export const GRUMBLESTONE_CONFIG: CombatantConfig = {
  ...SMALL_FRY,
  id: 'grumblestone',
  name: 'Grumblestone',
  npcName: 'Grumblestone',
  moveWeights: { strike: 0.2, dodge: 0.1, block: 0.7 },
  feintRate: 0.05,
  portraitSprite: npcAssets.grumblestone_idle,
  telegraphText: {
    strike: [
      '*The Grumblestone rocks backwards, ready to roll...*',
      '*The Grumblestone lowers its brow and leans at you...*',
    ],
    dodge: [
      '*The Grumblestone shuffles its feet sideways...*',
      '*The Grumblestone wobbles, about to tip to one side...*',
    ],
    block: [
      '*The Grumblestone tucks in its feet and sits down hard...*',
      '*The Grumblestone shuts its eyes and does its best to be a rock...*',
    ],
  },
  feintRevealText: ['It was only pretending to be a rock! Well, more of a rock.'],
  playerWinText: ['Clonk! The Grumblestone spins round twice.', 'Well read! A pebble pops off.'],
  playerLoseText: ['Bump! That was heavier than it looked.', 'Ouch! Right on the toe.'],
  drawText: ['You bounce off each other.', 'Neither of you budges. It grumbles.'],
  introText: 'You have woken a Grumblestone, and it was having such a nice nap...',
  victoryText:
    'The Grumblestone sighs like an avalanche, drops a few bits of itself and stomps off to find somewhere quieter.',
  defeatText: 'The Grumblestone sits on you until you are quite worn out...',
  goldReward: { min: 3, max: 8 },
  itemRewards: [
    { itemId: 'stone', quantity: 3, chance: 1 },
    { itemId: 'coal', quantity: 2, chance: 0.5 },
    { itemId: 'copper_ore', quantity: 2, chance: 0.35 },
  ],
};

export const TOADGRUMP_CONFIG: CombatantConfig = {
  ...SMALL_FRY,
  id: 'toadgrump',
  name: 'Toadgrump',
  npcName: 'Toadgrump',
  moveWeights: { strike: 0.7, dodge: 0.2, block: 0.1 },
  feintRate: 0.1,
  portraitSprite: npcAssets.toadgrump_idle,
  telegraphText: {
    strike: [
      '*The Toadgrump puffs itself up, ready to charge...*',
      '*The Toadgrump tips its cap at you like a battering ram...*',
    ],
    dodge: [
      '*The Toadgrump crouches down, ready to bounce...*',
      '*The Toadgrump hops from foot to foot...*',
    ],
    block: [
      '*The Toadgrump pulls its cap down over its ears...*',
      '*The Toadgrump hides under its own hat...*',
    ],
  },
  feintRevealText: ['Sneaky! It changed its mind halfway through.'],
  playerWinText: ['Boing! The Toadgrump bounces off the wall.', 'Got it! Spores go everywhere.'],
  playerLoseText: ['Pfff! A faceful of spores. Achoo!', 'Boing! It bounced right off you.'],
  drawText: ['You both sneeze at once.', 'You circle each other. It scowls.'],
  introText:
    'A Toadgrump stamps out of the dark. You have trodden on its favourite patch of damp...',
  victoryText: 'The Toadgrump huffs, turns round and stumps away, leaving a few mushrooms behind.',
  defeatText: 'So many spores... you sneeze until you have to sit down...',
  goldReward: { min: 3, max: 8 },
  itemRewards: [
    { itemId: 'mushroom', quantity: 2, chance: 0.8 },
    { itemId: 'forest_mushroom', quantity: 1, chance: 0.4 },
    { itemId: 'luminescent_toadstool', quantity: 1, chance: 0.3 },
    { itemId: 'ghost_lichen', quantity: 1, chance: 0.25 },
  ],
};

export const SHARDLING_CONFIG: CombatantConfig = {
  ...SMALL_FRY,
  id: 'shardling',
  name: 'Shardling',
  npcName: 'Shardling',
  moveWeights: { strike: 0.2, dodge: 0.65, block: 0.15 },
  feintRate: 0.15,
  portraitSprite: npcAssets.shardling_idle,
  telegraphText: {
    strike: [
      '*The Shardling points its sharpest end at you...*',
      '*The Shardling rings like a tiny, angry bell...*',
    ],
    dodge: [
      '*The Shardling glitters and slides to one side...*',
      '*The Shardling twirls on the spot, throwing rainbows...*',
    ],
    block: [
      '*The Shardling folds up as small as it can...*',
      '*The Shardling goes very still and very shiny...*',
    ],
  },
  feintRevealText: ['That was only its reflection!'],
  playerWinText: ['Ting! A chip flies off.', 'Well spotted! It rings like a dropped spoon.'],
  playerLoseText: ['Ouch, pointy!', 'It twinkles past and gives you a prod.'],
  drawText: ['Ting! Neither of you gives way.', 'You are both dazzled for a moment.'],
  introText: 'What you took for a crystal has opened its eyes, and they are not friendly...',
  victoryText:
    'The Shardling chimes once, crossly, and skitters off, shedding crystals as it goes.',
  defeatText: 'All those lights and rainbows make your head spin...',
  goldReward: { min: 5, max: 12 },
  itemRewards: [
    { itemId: 'quartz', quantity: 2, chance: 1 },
    { itemId: 'amethyst', quantity: 1, chance: 0.3 },
  ],
};

/** Mini-game id → config. The ids are what utils/npcs/mine/creatures.ts starts. */
export const MINE_CREATURE_CONFIGS: Record<string, CombatantConfig> = {
  'combat-encounter-grumblestone': GRUMBLESTONE_CONFIG,
  'combat-encounter-toadgrump': TOADGRUMP_CONFIG,
  'combat-encounter-shardling': SHARDLING_CONFIG,
};
