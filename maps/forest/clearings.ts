/**
 * What is in the clearings and at the ends of the side paths.
 *
 * Each of these puts something down and leaves the way round it open; anything
 * solid goes through `plot.solid`, which refuses to cut a trail.
 */
import { TileType, type Position, type Transition } from '../../types';
import { MAGIC_SHOP_SPAWN } from '../definitions/magicShop';
import type { MineGrid } from '../mine/mineGrid';
import type { WoodKind } from './kinds';

export interface Plot {
  rng: () => number;
  grid: MineGrid;
  tiles: TileType[][];
  transitions: Transition[];
  /** Put something solid down unless it would cut off somewhere. */
  solid: (x: number, y: number, tile: TileType) => boolean;
  /** Put something down that can be walked over, on bare ground. */
  soft: (x: number, y: number, tile: TileType) => boolean;
  /** Keep plants off these tiles. */
  reserve: (x: number, y: number, radius: number) => void;
}

type Fill = (plot: Plot, at: Position) => void;

const pick = <T>(rng: () => number, list: readonly T[]): T => list[Math.floor(rng() * list.length)];

/** Something soft at even steps round a circle. */
function ring({ soft }: Plot, { x, y }: Position, radius: number, tile: TileType, count: number) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    soft(x + Math.round(Math.cos(angle) * radius), y + Math.round(Math.sin(angle) * radius), tile);
  }
}

const pond: Fill = (plot, { x, y }) => {
  plot.solid(x, y, TileType.SMALL_LAKE);
  plot.reserve(x, y, 2);
  ring(plot, { x, y }, 3, TileType.WILD_IRIS, 5 + Math.floor(plot.rng() * 4));
};

const brook: Fill = (plot, { x, y }) => {
  plot.solid(x + 1, y, TileType.STREAM);
  plot.reserve(x, y, 3);
  ring(plot, { x: x - 1, y }, 4, TileType.WILD_IRIS, 6 + Math.floor(plot.rng() * 4));
};

const fairyRing: Fill = (plot, at) => {
  plot.soft(at.x, at.y, TileType.LUMINESCENT_TOADSTOOL);
  ring(plot, at, 3, TileType.MUSHROOM, 12);
  plot.reserve(at.x, at.y, 2);
};

const camp: Fill = (plot, { x, y }) => {
  plot.solid(x, y, TileType.CAMPFIRE);
  plot.solid(x - 2, y + 1, TileType.TREE_STUMP);
  plot.solid(x + 2, y + 1, TileType.TREE_STUMP);
  for (const [dx, dy] of [
    [-3, -1],
    [3, -1],
    [1, 3],
  ])
    plot.soft(x + dx, y + dy, TileType.BRANCH);
  plot.reserve(x, y, 2);
};

const meadow: Fill = (plot, at) => {
  const { rng } = plot;
  plot.solid(at.x, at.y, TileType.BEE_HIVE);
  for (let i = 0; i < 16; i++) {
    const angle = rng() * Math.PI * 2;
    const reach = 1.5 + rng() * 2.6;
    const flower = pick(rng, [
      TileType.MUSTARD_FLOWER,
      TileType.HEATHER,
      TileType.SHRINKING_VIOLET,
      TileType.MEADOW_GRASS,
    ]);
    plot.soft(
      at.x + Math.round(Math.cos(angle) * reach),
      at.y + Math.round(Math.sin(angle) * reach),
      flower
    );
  }
};

const well: Fill = (plot, { x, y }) => {
  plot.solid(x, y, TileType.WELL);
  plot.reserve(x, y, 2);
};

const mushroomGate: Fill = (plot, { x, y }) => {
  plot.reserve(x, y, 3);
  plot.grid.put(x - 2, y, TileType.MUSHROOM_CLUSTER);
  plot.grid.put(x + 2, y, TileType.MUSHROOM_CLUSTER);
  plot.grid.put(x, y, TileType.PATH);
  plot.transitions.push({
    fromPosition: { x, y },
    tileType: TileType.PATH,
    toMapId: 'mushroom_forest',
    toPosition: { x: 15, y: 17 },
    label: 'Follow the Mushrooms',
  });
};

const shop: Fill = (plot, { x, y }) => {
  plot.reserve(x, y, 1);
  plot.grid.put(x, y, TileType.SHOP_DOOR);
  plot.transitions.push({
    fromPosition: { x, y },
    tileType: TileType.SHOP_DOOR,
    toMapId: 'RANDOM_SHOP',
    toPosition: MAGIC_SHOP_SPAWN,
    label: 'To Shop',
  });
};

/** Where the Umbra Wolf lives. The wolf itself is put there by animals.ts. */
export const wolfHollow: Fill = (plot, at) => {
  for (const [dx, dy] of [
    [-3, -2],
    [3, -2],
  ])
    plot.solid(at.x + dx, at.y + dy, TileType.DEAD_SPRUCE);
  ring(plot, at, 3, TileType.WOLFSBANE, 6);
  plot.reserve(at.x, at.y, 1);
};

/** The last clearing before the Sacred Grove, already full of its flowers. */
export const groveEdge: Fill = (plot, at) => {
  plot.solid(at.x, at.y, TileType.FAIRY_OAK);
  ring(plot, at, 3, TileType.MOONPETAL, 4);
  ring(plot, { x: at.x, y: at.y + 1 }, 2, TileType.LUMINESCENT_TOADSTOOL, 3);
  plot.reserve(at.x, at.y, 2);
};

const MUSHROOM_GATE_CHANCE = 0.3;
const WELL_CHANCE = 0.12;
/** The magic shop is a find for those who have come a long way: never before this stretch. */
export const SHOP_FROM = 8;
const SHOP = { first: 0.03, perStretch: 0.01, most: 0.1 };
export const shopChance = (depth: number) =>
  depth < SHOP_FROM ? 0 : Math.min(SHOP.first + (depth - SHOP_FROM) * SHOP.perStretch, SHOP.most);

/** Which clearings to have, in order of preference, without repeating one. */
export function clearingFills(rng: () => number, kind: WoodKind, depth: number): Fill[] {
  const fills: Fill[] = [];
  if (rng() < shopChance(depth)) fills.push(shop);
  if (rng() < MUSHROOM_GATE_CHANCE) fills.push(mushroomGate);
  if (rng() < WELL_CHANCE) fills.push(well);
  const usual = [brook, pond, fairyRing, camp, meadow];
  if (kind.wet) fills.unshift(usual.shift()!);
  while (usual.length > 0) fills.push(...usual.splice(Math.floor(rng() * usual.length), 1));
  return fills;
}

/** Behind the brambles: things that are hard to come by anywhere else. */
const SECRETS: readonly Fill[] = [
  (plot, at) => ring(plot, at, 1, TileType.MOONPETAL, 2),
  (plot, at) => ring(plot, at, 1, TileType.ADDERSMEAT, 2),
  (plot, at) => ring(plot, at, 1, TileType.WOLFSBANE, 3),
  (plot, at) => ring(plot, at, 1, TileType.LUMINESCENT_TOADSTOOL, 2),
  (plot, at) => void plot.solid(at.x, at.y, TileType.BEE_HIVE),
];
/** At the end of an open side path: worth the detour, but nothing rare. */
const FINDS: readonly Fill[] = [
  (plot, at) => void plot.solid(at.x, at.y, TileType.TREE_STUMP),
  (plot, at) => void plot.solid(at.x, at.y, TileType.TREE_STUMP),
  (plot, at) => void plot.solid(at.x, at.y, TileType.BLUEBERRY_BUSH),
  (plot, at) => ring(plot, at, 1, TileType.WILD_STRAWBERRY, 4),
  (plot, at) => ring(plot, at, 1, TileType.FOREST_MUSHROOM, 3),
  (plot, at) => ring(plot, at, 1, TileType.SHRINKING_VIOLET, 3),
];
export const fillSecret: Fill = (plot, at) => pick(plot.rng, SECRETS)(plot, at);
export const fillDeadEnd: Fill = (plot, at) => pick(plot.rng, FINDS)(plot, at);
