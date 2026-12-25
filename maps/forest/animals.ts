/** Who is about in a stretch of forest today, and where. */
import type { NPC, Position } from '../../types';
import {
  createBunnyflyNPC,
  createChillBearNPC,
  createDeerNPC,
  createPossumNPC,
  createPuffleNPC,
  createSparrowNPC,
  createSuffleNPC,
  createUmbraWolfNPC,
} from '../../utils/npcFactories';

type Make = (id: string, position: Position, name?: string) => NPC;

/** `most` of them at once, if any are about at all. */
const ANIMALS: ReadonlyArray<{
  id: string;
  name: string;
  chance: number;
  most: number;
  make: Make;
}> = [
  { id: 'chill_bear', name: 'Chill Bear', chance: 0.2, most: 1, make: createChillBearNPC },
  { id: 'bunnyfly', name: 'Bunnyfly', chance: 0.8, most: 3, make: createBunnyflyNPC },
  { id: 'sparrow', name: 'Sparrow', chance: 0.7, most: 2, make: createSparrowNPC },
  { id: 'deer', name: 'Deer', chance: 0.6, most: 2, make: createDeerNPC },
  { id: 'possum', name: 'Possum', chance: 0.15, most: 1, make: createPossumNPC },
];
const PAIR_CHANCE = 0.05;
/** A wolf away from its hollow. Never in the first stretch, beside the village. */
const STRAY_WOLF_CHANCE = 0.12;

/**
 * @param spots free ground to stand on, well away from the way in
 * @param lair the wolf's hollow, if this stretch is one
 */
export function forestAnimals(
  rng: () => number,
  seed: number,
  depth: number,
  spots: Position[],
  lair: Position | null
): NPC[] {
  const npcs: NPC[] = [];
  /** A spot nobody else is near, or none if it is too crowded. */
  const APART = 4;
  const takeSpot = (): Position | null => {
    for (let attempt = 0; attempt < 30 && spots.length > 0; attempt++) {
      const { x, y } = spots[Math.floor(rng() * spots.length)];
      const at = { x: x + 0.5, y: y + 0.5 };
      if (npcs.every(({ position: p }) => Math.hypot(p.x - at.x, p.y - at.y) >= APART)) return at;
    }
    return null;
  };

  const stray = rng() < STRAY_WOLF_CHANCE && depth > 1;
  const den = lair ? { x: lair.x + 0.5, y: lair.y + 0.5 } : stray ? takeSpot() : null;
  if (den) npcs.push(createUmbraWolfNPC(`umbra_wolf_${seed}`, den, 'Umbra Wolf'));

  for (const { id, name, chance, most, make } of ANIMALS) {
    if (rng() >= chance) continue;
    const count = 1 + Math.floor(rng() * most);
    for (let i = 0; i < count; i++) {
      const at = takeSpot();
      if (!at) break;
      const which = most === 1 ? `${id}_${seed}` : `${id}_${seed}_${i}`;
      npcs.push(make(which, at, i === 0 ? name : `${name} ${i + 1}`));
    }
  }

  // Puffle and Suffle are only ever seen together.
  if (rng() < PAIR_CHANCE) {
    const at = takeSpot();
    const beside = at && spots.find((s) => s.y + 0.5 === at.y && Math.abs(s.x + 0.5 - at.x) === 1);
    if (at && beside) {
      npcs.push(createPuffleNPC(`puffle_${seed}`, at, 'Puffle'));
      npcs.push(
        createSuffleNPC(`suffle_${seed}`, { x: beside.x + 0.5, y: beside.y + 0.5 }, 'Suffle')
      );
    }
  }
  return npcs;
}
