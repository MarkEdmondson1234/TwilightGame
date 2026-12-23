/**
 * Combat Encounter — Mini-Game Definitions
 *
 * One definition per antagonist, all sharing the same component.
 * Uses npcNameMatch for dynamic NPC IDs (e.g. goblin_depth_5_12345).
 */

import type { MiniGameDefinition } from '../types';
import { lazyMiniGame } from '../lazyMiniGame';
import { MINE_CREATURE_CONFIGS } from './mineCreatures';

const CombatEncounter = lazyMiniGame(() => import('./CombatEncounter').then((m) => m.default));

export const goblinCombatDefinition: MiniGameDefinition = {
  id: 'combat-encounter-goblin',
  displayName: 'Confront',
  description: 'Stand your ground against the goblin!',
  icon: '\u2694\uFE0F',
  colour: '#8b4513',
  component: CombatEncounter,
  triggers: {
    npcNameMatch: 'Goblin',
  },
  customBackdrop: true,
};

export const umbraWolfCombatDefinition: MiniGameDefinition = {
  id: 'combat-encounter-wolf',
  displayName: 'Confront',
  description: 'Face the Umbra Wolf!',
  icon: '\u2694\uFE0F',
  colour: '#4a3060',
  component: CombatEncounter,
  triggers: {
    npcNameMatch: 'Umbra Wolf',
  },
  customBackdrop: true,
};

export const mineCreatureCombatDefinitions: MiniGameDefinition[] = Object.entries(
  MINE_CREATURE_CONFIGS
).map(([id, { name }]) => ({
  id,
  displayName: 'Confront',
  description: `Stand up to the ${name}!`,
  icon: '\u2694\uFE0F',
  colour: '#5e5a66',
  component: CombatEncounter,
  triggers: { npcNameMatch: name },
  customBackdrop: true,
}));
