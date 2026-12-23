/**
 * How the outdoor areas join up: every way between them, both ends together.
 *
 *            Sea Side ───── Ruins ─── (Juniper's grove)
 *               │      ╲      │   ╲
 *               │       Village ── Forest ─── deeper…
 *               │      ╱      │   ╱
 *          Magical Lake ─── Farm ─── (Orchard, south)
 *
 * Going round: Sea Side → Ruins → Forest → Farm → Magical Lake → Sea Side, with
 * the village in the middle and a path to it from each. You leave by the side of
 * the map the next place lies on, and arrive on the side you came from.
 *
 * Add or move a way here, not in the map files: they take theirs from `gatesOf()`,
 * so the two ends cannot disagree. `tests/worldGates.test.ts` walks every one.
 * Doors of buildings stay with their maps.
 */
import { TileType, type Position, type Transition } from '../types';

export interface GateEnd {
  /** Map id, or 'RANDOM_FOREST' for the first stretch of the forest */
  map: string;
  /** The gate itself */
  at: Position;
  /** Where you stand having come through from the other side */
  arrive: Position;
  /** What the sign at this end says */
  sign: string;
  /** Extra conditions on leaving from this end */
  only?: Pick<Transition, 'requiresQuest' | 'requiresQuestStage'>;
}

export const FOREST = 'RANDOM_FOREST';

export const WORLD_GATES: ReadonlyArray<readonly [GateEnd, GateEnd]> = [
  // ── From the village outwards ──
  [
    { map: 'village', at: { x: 18, y: 1 }, arrive: { x: 18.5, y: 2.5 }, sign: 'To Ancient Ruins' },
    { map: 'ruins', at: { x: 21, y: 18 }, arrive: { x: 21.5, y: 17.5 }, sign: 'To Village' },
  ],
  [
    { map: 'village', at: { x: 28, y: 15 }, arrive: { x: 27.5, y: 15.5 }, sign: 'To Forest' },
    { map: FOREST, at: { x: 1, y: 15 }, arrive: { x: 3, y: 15 }, sign: 'Back to Village' },
  ],
  [
    { map: 'village', at: { x: 15, y: 28 }, arrive: { x: 15.5, y: 27.5 }, sign: 'To Farm' },
    { map: 'farm_area', at: { x: 8, y: 0 }, arrive: { x: 8.5, y: 1.5 }, sign: 'To Village' },
  ],
  [
    { map: 'village', at: { x: 1, y: 15 }, arrive: { x: 2.5, y: 15.5 }, sign: 'To Magical Lake' },
    { map: 'magical_lake', at: { x: 28, y: 15 }, arrive: { x: 27.5, y: 15.5 }, sign: 'To Village' },
  ],
  [
    { map: 'village', at: { x: 1, y: 7 }, arrive: { x: 2.5, y: 7.5 }, sign: 'To the Sea Side' },
    { map: 'seaSide', at: { x: 7, y: 8 }, arrive: { x: 7.5, y: 7.5 }, sign: 'To Village' },
  ],
  [
    {
      map: 'village',
      at: { x: 1, y: 22 },
      arrive: { x: 2.5, y: 22.5 },
      sign: 'To Personal Garden',
    },
    {
      map: 'personal_garden',
      at: { x: 14, y: 17 },
      arrive: { x: 13.5, y: 17.5 },
      sign: 'To Village',
    },
  ],

  // ── Round the outside ──
  [
    { map: 'seaSide', at: { x: 13, y: 7 }, arrive: { x: 12.5, y: 7.5 }, sign: 'To Ancient Ruins' },
    {
      map: 'ruins',
      at: { x: 8, y: 18 },
      arrive: { x: 8.5, y: 17.5 },
      sign: 'Down to the Sea Side',
    },
  ],
  [
    { map: 'ruins', at: { x: 28, y: 14 }, arrive: { x: 27.5, y: 14.5 }, sign: 'To Forest' },
    { map: FOREST, at: { x: 20, y: 1 }, arrive: { x: 20.5, y: 2.5 }, sign: 'To Ancient Ruins' },
  ],
  [
    { map: FOREST, at: { x: 20, y: 28 }, arrive: { x: 20.5, y: 27.5 }, sign: 'To Farm' },
    { map: 'farm_area', at: { x: 18, y: 6 }, arrive: { x: 17.5, y: 6.5 }, sign: 'To Forest' },
  ],
  [
    { map: 'farm_area', at: { x: 1, y: 12 }, arrive: { x: 2.5, y: 12.5 }, sign: 'To Magical Lake' },
    { map: 'magical_lake', at: { x: 14, y: 28 }, arrive: { x: 14.5, y: 27.5 }, sign: 'To Farm' },
  ],
  [
    {
      map: 'magical_lake',
      at: { x: 16, y: 1 },
      arrive: { x: 16.5, y: 2.5 },
      sign: 'To the Sea Side',
    },
    { map: 'seaSide', at: { x: 1, y: 7 }, arrive: { x: 2.5, y: 7.5 }, sign: 'To Magical Lake' },
  ],

  // ── Beyond the ring ──
  [
    { map: 'farm_area', at: { x: 7, y: 24 }, arrive: { x: 7.5, y: 23.5 }, sign: 'To Orchard' },
    { map: 'orchard', at: { x: 8, y: 1 }, arrive: { x: 8.5, y: 2.5 }, sign: 'To Farm' },
  ],
  [
    {
      map: 'ruins',
      at: { x: 13, y: 3 },
      arrive: { x: 13.5, y: 4.5 },
      sign: "To Juniper's Grove",
      only: { requiresQuest: 'althea_chores', requiresQuestStage: 3 },
    },
    { map: 'witch_hut', at: { x: 11, y: 29 }, arrive: { x: 11, y: 28 }, sign: 'To Ancient Ruins' },
  ],
];

/** Where the hidden places in the forest let you out: the forest edge of the village. */
export const FOREST_EDGE_OF_VILLAGE: Position = WORLD_GATES[1][0].arrive;

/** The ways out of one outdoor area, ready for its `transitions`. */
export function gatesOf(map: string): Transition[] {
  return WORLD_GATES.flatMap(([a, b]) => {
    const [here, there] = a.map === map ? [a, b] : [b, a];
    if (here.map !== map) return [];
    return [
      {
        fromPosition: { ...here.at },
        tileType: TileType.PATH,
        toMapId: there.map,
        toPosition: { ...there.arrive },
        label: here.sign,
        ...here.only,
      },
    ];
  });
}

/** The gates standing on one map, with where each is entered. */
export function gateEndsOn(map: string): GateEnd[] {
  return WORLD_GATES.flat().filter((end) => end.map === map);
}
