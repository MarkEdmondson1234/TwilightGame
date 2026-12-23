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

/** Legs go this much faster (as a share of the usual time) when chasing. */
const CHASING_STEP = 0.57;

interface CreatureLook {
  name: string;
  /** The first one is also the portrait. */
  standing: string[];
  walk: string[];
  /** Time for one whole walk, so a longer drawn cycle is not a slower one. */
  walkCycleMs: number;
  scale: number;
  pursuitSpeed: number;
  mood: string;
}

/** A creature that blinks now and then, and walks by lifting one foot at a time. */
const twoStep = (idle: string, blink: string, walk1: string, walk2: string) => ({
  standing: [idle, idle, idle, blink],
  walk: [walk1, walk2],
  walkCycleMs: 600,
});

export const CREATURES: Record<CreatureKind, CreatureLook> = {
  grumblestone: {
    name: 'Grumblestone',
    standing: [npcAssets.grumblestone_1],
    walk: [
      npcAssets.grumblestone_1,
      npcAssets.grumblestone_2,
      npcAssets.grumblestone_3,
      npcAssets.grumblestone_4,
      npcAssets.grumblestone_5,
      npcAssets.grumblestone_6,
      npcAssets.grumblestone_7,
    ],
    walkCycleMs: 1050,
    scale: 2.2, // The drawing has room round it; its body is half the picture's width
    pursuitSpeed: 0.9,
    mood: '*The boulder opens one eye. It looks as if it was having a very nice nap.*',
  },
  toadgrump: {
    name: 'Toadgrump',
    ...twoStep(
      npcAssets.toadgrump_idle,
      npcAssets.toadgrump_blink,
      npcAssets.toadgrump_walk1,
      npcAssets.toadgrump_walk2
    ),
    scale: 1.6,
    pursuitSpeed: 1.1,
    mood: '*The toadstool scowls up at you and puffs out a small, cross cloud of spores.*',
  },
  shardling: {
    name: 'Shardling',
    ...twoStep(
      npcAssets.shardling_idle,
      npcAssets.shardling_blink,
      npcAssets.shardling_walk1,
      npcAssets.shardling_walk2
    ),
    scale: 1.7,
    pursuitSpeed: 1.4,
    mood: '*The crystal tinkles crossly and shuffles its feet.*',
  },
};

export function createMineCreature(kind: CreatureKind, id: string, position: Position): NPC {
  const { name, standing, walk, walkCycleMs, scale, pursuitSpeed, mood } = CREATURES[kind];
  const stepMs = walkCycleMs / walk.length;
  return createWanderingNPC({
    id,
    name,
    position,
    direction: Direction.Down,
    sprite: standing[0],
    portraitSprite: standing[0],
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
        sprites: standing,
        animationSpeed: 450,
        duration: 5000,
        nextState: 'roaming',
      },
      roaming: { sprites: walk, animationSpeed: stepMs, duration: 3000, nextState: 'standing' },
      pursuing: { sprites: walk, animationSpeed: stepMs * CHASING_STEP },
    },
    dialogue: [{ id: 'greeting', text: mood }],
    friendshipConfig: { canBefriend: false, startingPoints: 0 },
  });
}
