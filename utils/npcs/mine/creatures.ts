/**
 * The small, grumpy things that live in the mines.
 *
 * Each is a quick two-hit scuffle rather than a boss: they notice you from
 * nearby, waddle over, and drop something useful when they give up. How they
 * fight is in minigames/combat-encounter/mineCreatures.ts, matched by name.
 */
import { type NPC, Direction, type Position } from '../../../types';
import { npcAssets } from '../../../assets';
import { createWanderingNPC } from '../createNPC';

export type CreatureKind = 'grumblestone' | 'toadgrump' | 'shardling';

interface CreatureLook {
  name: string;
  frames: { idle: string; blink: string; walk1: string; walk2: string };
  scale: number;
  pursuitSpeed: number;
  mood: string;
}

export const CREATURES: Record<CreatureKind, CreatureLook> = {
  grumblestone: {
    name: 'Grumblestone',
    frames: {
      idle: npcAssets.grumblestone_idle,
      blink: npcAssets.grumblestone_blink,
      walk1: npcAssets.grumblestone_walk1,
      walk2: npcAssets.grumblestone_walk2,
    },
    scale: 1.7,
    pursuitSpeed: 0.9,
    mood: '*The boulder opens one eye. It looks as if it was having a very nice nap.*',
  },
  toadgrump: {
    name: 'Toadgrump',
    frames: {
      idle: npcAssets.toadgrump_idle,
      blink: npcAssets.toadgrump_blink,
      walk1: npcAssets.toadgrump_walk1,
      walk2: npcAssets.toadgrump_walk2,
    },
    scale: 1.6,
    pursuitSpeed: 1.1,
    mood: '*The toadstool scowls up at you and puffs out a small, cross cloud of spores.*',
  },
  shardling: {
    name: 'Shardling',
    frames: {
      idle: npcAssets.shardling_idle,
      blink: npcAssets.shardling_blink,
      walk1: npcAssets.shardling_walk1,
      walk2: npcAssets.shardling_walk2,
    },
    scale: 1.7,
    pursuitSpeed: 1.4,
    mood: '*The crystal tinkles crossly and shuffles its feet.*',
  },
};

export function createMineCreature(kind: CreatureKind, id: string, position: Position): NPC {
  const { name, frames, scale, pursuitSpeed, mood } = CREATURES[kind];
  const walk = [frames.walk1, frames.walk2];
  return createWanderingNPC({
    id,
    name,
    position,
    direction: Direction.Down,
    sprite: frames.idle,
    portraitSprite: frames.idle,
    scale,
    interactionRadius: 1.2,
    noFlip: true,
    initialState: 'standing',
    hostileConfig: {
      detectionRadius: 3.5,
      contactRadius: 1,
      pursuitSpeed,
      combatMiniGameId: `combat-encounter-${kind}`,
      // Long enough to walk away after losing or running, without a rematch.
      combatCooldownMs: 8000,
    },
    states: {
      standing: {
        sprites: [frames.idle, frames.idle, frames.idle, frames.blink],
        animationSpeed: 450,
        duration: 5000,
        nextState: 'roaming',
      },
      roaming: { sprites: walk, animationSpeed: 300, duration: 3000, nextState: 'standing' },
      pursuing: { sprites: walk, animationSpeed: 170 },
    },
    dialogue: [{ id: 'greeting', text: mood }],
    friendshipConfig: { canBefriend: false, startingPoints: 0 },
  });
}
