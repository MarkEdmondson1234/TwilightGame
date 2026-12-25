/**
 * The kinds of wood a stretch of forest can be: which trees stand in it, what
 * grows on the ground, how many side paths are overgrown, and how dark it is.
 *
 * The kind comes from the day's seed, so everybody walking there sees the same.
 * It never depends on the season, which each plant's own pictures look after.
 */
import { TileType } from '../../types';
import { hashString } from '../../utils/seededRandom';

/** How many of each to try to plant. */
export type Planting = ReadonlyArray<readonly [TileType, number]>;

export interface WoodKind {
  name: string;
  /** Trees in the thicket. The numbers are shares, not counts. */
  trees: Planting;
  /** Solid bushes at the edges of the trails. */
  bushes: Planting;
  /** Flowers, ferns and mushrooms on open ground. */
  ground: Planting;
  /** Share of dead ends closed by brambles, with something rarer behind them. */
  overgrown: number;
  /** Fixed darkness for a wood too thick for the sun. Left out, the time of day decides. */
  darkness?: number;
  fireflies?: number;
  /** Clearings are more likely to have water in them. */
  wet?: boolean;
}

const {
  TREE,
  TREE_BIG,
  OAK_TREE,
  SPRUCE_TREE,
  SPRUCE_TREE_SMALL,
  SAKURA_TREE,
  DEAD_SPRUCE,
  WILLOW_TREE,
  FIR_TREE_SMALL,
  BUSH,
  BRAMBLES,
  HAZEL_BUSH,
  BLUEBERRY_BUSH,
  FERN,
  MUSHROOM,
  MEADOW_GRASS,
  MUSTARD_FLOWER,
  FOREST_MUSHROOM,
  SHRINKING_VIOLET,
  HEATHER,
  WILD_STRAWBERRY,
  LUMINESCENT_TOADSTOOL,
} = TileType;

/** Found in every wood, so that no plant depends on the luck of the day. */
const EVERYWHERE: Planting = [
  [MUSTARD_FLOWER, 6],
  [FOREST_MUSHROOM, 5],
  [SHRINKING_VIOLET, 4],
  [HEATHER, 5],
];

const BIRCH: WoodKind = {
  name: 'Birch Wood',
  trees: [
    [TREE, 6],
    [TREE_BIG, 2],
    [SPRUCE_TREE_SMALL, 2],
    [DEAD_SPRUCE, 1],
  ],
  bushes: [
    [HAZEL_BUSH, 5],
    [BLUEBERRY_BUSH, 3],
    [BUSH, 6],
    [BRAMBLES, 3],
  ],
  ground: [...EVERYWHERE, [FERN, 22], [MEADOW_GRASS, 10], [MUSHROOM, 12], [WILD_STRAWBERRY, 3]],
  overgrown: 0.4,
};
const OAK: WoodKind = {
  name: 'Old Oak Wood',
  trees: [
    [OAK_TREE, 6],
    [TREE, 3],
    [SPRUCE_TREE, 1],
    [DEAD_SPRUCE, 1],
  ],
  bushes: [
    [HAZEL_BUSH, 6],
    [BLUEBERRY_BUSH, 2],
    [BUSH, 5],
    [BRAMBLES, 4],
  ],
  ground: [...EVERYWHERE, [FOREST_MUSHROOM, 5], [FERN, 26], [MUSHROOM, 16], [MEADOW_GRASS, 5]],
  overgrown: 0.5,
};
const BLOSSOM: WoodKind = {
  name: 'Blossom Glade',
  trees: [
    [SAKURA_TREE, 5],
    [TREE, 4],
    [SPRUCE_TREE_SMALL, 1],
    [DEAD_SPRUCE, 1],
  ],
  bushes: [
    [BLUEBERRY_BUSH, 5],
    [HAZEL_BUSH, 2],
    [BUSH, 5],
    [BRAMBLES, 2],
  ],
  ground: [
    ...EVERYWHERE,
    [SHRINKING_VIOLET, 6],
    [HEATHER, 5],
    [MUSTARD_FLOWER, 5],
    [MEADOW_GRASS, 14],
    [FERN, 10],
    [MUSHROOM, 6],
    [WILD_STRAWBERRY, 5],
  ],
  overgrown: 0.4,
};
const WILLOW: WoodKind = {
  name: 'Willow Brook',
  trees: [
    [WILLOW_TREE, 4],
    [TREE, 5],
    [OAK_TREE, 2],
    [SPRUCE_TREE_SMALL, 1],
  ],
  bushes: [
    [BLUEBERRY_BUSH, 4],
    [BUSH, 6],
    [HAZEL_BUSH, 2],
    [BRAMBLES, 2],
  ],
  ground: [...EVERYWHERE, [FERN, 30], [MEADOW_GRASS, 12], [MUSHROOM, 12]],
  overgrown: 0.4,
  wet: true,
};
const PINES: WoodKind = {
  name: 'Whispering Pines',
  trees: [
    [SPRUCE_TREE, 5],
    [SPRUCE_TREE_SMALL, 5],
    [DEAD_SPRUCE, 2],
  ],
  bushes: [
    [BLUEBERRY_BUSH, 5],
    [BUSH, 4],
    [BRAMBLES, 4],
  ],
  ground: [...EVERYWHERE, [FIR_TREE_SMALL, 18], [FERN, 16], [MUSHROOM, 14], [HEATHER, 5]],
  overgrown: 0.5,
  darkness: 0.36,
  fireflies: 5,
};
const TANGLE: WoodKind = {
  name: 'Bramble Tangle',
  trees: [
    [TREE, 3],
    [DEAD_SPRUCE, 3],
    [OAK_TREE, 2],
    [SPRUCE_TREE_SMALL, 2],
  ],
  bushes: [
    [BRAMBLES, 12],
    [HAZEL_BUSH, 3],
    [BUSH, 3],
  ],
  ground: [...EVERYWHERE, [FERN, 20], [MUSHROOM, 14], [WILD_STRAWBERRY, 5], [MEADOW_GRASS, 4]],
  overgrown: 1,
};
const FIREFLIES: WoodKind = {
  name: 'Firefly Hollow',
  trees: [
    [OAK_TREE, 3],
    [WILLOW_TREE, 2],
    [SPRUCE_TREE, 2],
    [DEAD_SPRUCE, 2],
  ],
  bushes: [
    [BUSH, 5],
    [HAZEL_BUSH, 3],
    [BRAMBLES, 3],
  ],
  ground: [...EVERYWHERE, [LUMINESCENT_TOADSTOOL, 7], [FERN, 24], [MUSHROOM, 20]],
  overgrown: 0.6,
  darkness: 0.5,
  fireflies: 14,
};

/** By the village it is always one of the gentle ones. Dark woods begin further in. */
const GENTLE = [BIRCH, OAK, BLOSSOM];
const DEEPER = [...GENTLE, WILLOW, PINES, TANGLE];
const DEEPEST = [BIRCH, OAK, BLOSSOM, WILLOW, PINES, TANGLE, FIREFLIES, FIREFLIES];
const DARK_FROM = 3;

export const WOOD_KINDS: readonly WoodKind[] = [...DEEPER, FIREFLIES];

export function woodKind(seed: number, depth: number): WoodKind {
  const kinds = depth <= 1 ? GENTLE : depth < DARK_FROM ? DEEPER : DEEPEST;
  return kinds[hashString(`wood:${seed}`) % kinds.length];
}
