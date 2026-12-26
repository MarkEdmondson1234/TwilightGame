/**
 * A stretch of forest: open wood and clearings, with thickets to wander round.
 *
 * A pure function of `(seed, depth)`, because two players in `forest_<seed>` each
 * build it for themselves. Never use Math.random() or the season here
 * (tests/proceduralDeterminism.test.ts).
 */
import { tileAssets } from '../../assets';
import { metadataCache } from '../../utils/MetadataCache';
import { TileType, type MapDefinition, type Position, type Transition } from '../../types';
import { createSeededRandom } from '../../utils/seededRandom';
import { MineGrid } from '../mine/mineGrid';
import { FOREST, gateEndsOn, gatesOf } from '../worldGates';
import { forestAnimals } from './animals';
import {
  clearingFills,
  fillDeadEnd,
  fillSecret,
  groveEdge,
  wolfHollow,
  type Plot,
} from './clearings';
import { planGround, type DeadEnd } from './groundPlan';
import { woodKind, type Planting } from './kinds';
import { tilesUnder, touchesThicket } from './pictures';
import {
  FOREST_SPAWN,
  forestSize,
  hasWaystone,
  isGroveEdge,
  isWolfHollow,
  trailMarking,
  WAYSTONE_POSITION,
} from './stretches';

const GROVE_ARRIVAL: Position = { x: 17, y: 33 };
/** Trees are the dearest thing to draw, so there is a limit however big the forest is. */
const MOST_TREES = 90;
/** Open tiles a tree's picture may hang over: more, and it hides the trail behind it. */
const MOST_HIDDEN = 5;
const MOST_HIDDEN_BY_ONE = 14;
/** Trees standing on their own in the open, and how far apart, so there is always a way between. */
const OPEN_TREES = 34;
const OPEN_TREES_APART = 3;
const MOST_HIDDEN_IN_OPEN = 24;
const WITHIN_REACH: Planting = [
  [TileType.TREE_STUMP, 2],
  [TileType.DEAD_SPRUCE, 2],
  [TileType.SPRUCE_TREE_SMALL, 3],
  [TileType.SAKURA_TREE, 1],
];
/** No animal is this near the way in, in steps. */
const ANIMALS_FROM = 9;
const TRIES = 40;
/** Tiles left clear between trees, or they pile up into one. */
const TREES_APART = 2;
const LAKES_FROM = 3;
const LAKE_CHANCE = 0.2;
const LAKE_CLEARING = 7;

export function generateRandomForest(seed: number = Date.now(), depth = 1): MapDefinition {
  const rng = createSeededRandom(seed);
  const kind = woodKind(seed, depth);
  // Only the first stretch lies beside the village's neighbours.
  const gates = gatesOf(FOREST).filter((gate) => depth === 1 || gate.toMapId === 'village');
  const sideGates =
    depth === 1
      ? gateEndsOn(FOREST)
          .map(({ at }) => at)
          .filter(({ x, y }) => x !== 1 || y !== FOREST_SPAWN.y)
      : [];
  const plan = planGround(rng, forestSize(depth), sideGates);
  const { width, height, open } = plan;
  // Now and then one clearing is wide enough for a whole lake.
  const lake =
    depth >= LAKES_FROM && !hasWaystone(depth) && rng() < LAKE_CHANCE
      ? plan.clearings.pop()?.middle
      : undefined;
  if (lake) plan.carve(lake, LAKE_CLEARING);
  const tiles = open.map((row) => row.map((o) => (o ? TileType.GRASS : TileType.THICKET)));
  const grid = new MineGrid(tiles);
  // A corner that the trails missed: open, but with no way in.
  grid.distancesFrom(FOREST_SPAWN).forEach((step, i) => {
    const x = i % width;
    const y = Math.floor(i / width);
    if (step < 0 && open[y][x]) {
      open[y][x] = false;
      grid.put(x, y, TileType.THICKET);
    }
  });
  const isThicket = (x: number, y: number) =>
    x < 0 || y < 0 || x >= width || y >= height || tiles[y][x] === TileType.THICKET;

  const grove = isGroveEdge(depth);
  const transitions: Transition[] = [
    ...gates,
    {
      fromPosition: plan.wayOn,
      tileType: TileType.PATH,
      toMapId: grove ? 'deep_forest' : 'RANDOM_FOREST',
      toPosition: grove ? { ...GROVE_ARRIVAL } : { ...FOREST_SPAWN },
      label: grove ? 'A Strange Light Ahead...' : 'Deeper into Forest',
    },
  ];

  // --- Where nothing may grow --------------------------------------------------------
  const reserved = Array.from({ length: height }, () => Array<boolean>(width).fill(false));
  const reserve = (x: number, y: number, radius: number) => {
    for (let ty = Math.max(0, y - radius); ty <= Math.min(height - 1, y + radius); ty++) {
      for (let tx = Math.max(0, x - radius); tx <= Math.min(width - 1, x + radius); tx++) {
        reserved[ty][tx] = true;
      }
    }
  };
  reserve(FOREST_SPAWN.x - 1, FOREST_SPAWN.y, 2);
  for (const { fromPosition: at } of transitions) {
    reserve(at.x, at.y, 1);
    grid.put(at.x, at.y, TileType.PATH);
  }
  for (const { arrive } of depth === 1 ? gateEndsOn(FOREST) : [])
    reserve(Math.floor(arrive.x), Math.floor(arrive.y), 1);

  const bare = (x: number, y: number) => tiles[y]?.[x] === TileType.GRASS && !reserved[y][x];
  const plot: Plot = {
    rng,
    grid,
    tiles,
    transitions,
    solid: (x, y, tile) => bare(x, y) && grid.tryPut(x, y, tile, FOREST_SPAWN),
    soft: (x, y, tile) => {
      if (!bare(x, y) || !grid.isFree(x, y)) return false;
      grid.put(x, y, tile);
      return true;
    },
    reserve,
  };

  if (lake) {
    plot.solid(lake.x, lake.y, TileType.MAGICAL_LAKE);
    reserve(lake.x, lake.y, 6);
  }

  // --- Clearings -----------------------------------------------------------------------
  if (hasWaystone(depth)) {
    const { x, y } = WAYSTONE_POSITION;
    grid.put(x, y, TileType.WAYSTONE);
    reserve(x, y, 1);
  }
  const fromStart = grid.distancesFrom(FOREST_SPAWN);
  const stepsTo = ({ x, y }: Position) => fromStart[y * width + x];
  const clearings = plan.clearings
    .map(({ middle }) => middle)
    .sort((a, b) => stepsTo(b) - stepsTo(a));
  const lair = isWolfHollow(depth) ? (clearings[0] ?? null) : null;
  const landmark = lair ? wolfHollow : grove ? groveEdge : null;
  const fills = clearingFills(rng, kind, depth);
  if (landmark) fills.unshift(landmark);
  clearings.forEach((at, i) => fills[i]?.(plot, at));

  // --- Side paths ------------------------------------------------------------------------
  for (const end of plan.deadEnds) {
    const closed = rng() < kind.overgrown && canOvergrow(grid, end);
    (closed ? fillSecret : fillDeadEnd)(plot, end.middle);
    // Last, because nothing solid can be tried out where nobody can walk.
    if (closed) for (const { x, y } of end.pass) grid.put(x, y, TileType.BRAMBLES);
    reserve(end.middle.x, end.middle.y, 1);
  }

  // --- The marked trail -----------------------------------------------------------------------
  const marking = trailMarking(depth);
  const marked = [plan.wayOn, ...sideGates];
  for (const to of marked) {
    for (const { x, y } of wayTo(grid, to)) {
      reserved[y][x] = true;
      if (tiles[y][x] === TileType.GRASS && rng() < marking) grid.put(x, y, TileType.PATH);
    }
  }

  // --- What no picture may cover ---------------------------------------------------------------
  // Doors, ways out and the waystone, with the tile in front of each.
  const inView = new Set<number>();
  const keepInView = ({ x, y }: Position) => {
    inView.add(y * width + x);
    inView.add((y + 1) * width + x);
  };
  transitions.forEach(({ fromPosition }) => keepInView(fromPosition));
  if (hasWaystone(depth)) keepInView(WAYSTONE_POSITION);
  const hidesDoor = (tile: TileType, x: number, y: number) =>
    tilesUnder(tile, x, y).some((at) => inView.has(at.y * width + at.x));

  // --- Trees in the thicket ------------------------------------------------------------------
  const spaced = createSpacing(tiles);
  const species = kind.trees.flatMap(([tile, share]) => Array<TileType>(share).fill(tile));
  const spots: Position[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) if (isDeep(isThicket, x, y)) spots.push({ x, y });
  }
  shuffle(rng, spots);
  let trees = 0;
  for (const { x, y } of spots) {
    if (trees >= MOST_TREES) break;
    if (!isDeep(isThicket, x, y) || !spaced.isClear(x, y)) continue;
    const tree = species[Math.floor(rng() * species.length)];
    if (hidesDoor(tree, x, y) || hiddenBy(tree, x, y, open) > MOST_HIDDEN) continue;
    grid.put(x, y, tree);
    spaced.mark(x, y, TREES_APART);
    trees++;
  }

  // --- Bushes near the edges, then flowers and ferns on the ground -----------------------------
  const ground: Position[] = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) if (bare(x, y)) ground.push({ x, y });
  }
  const atEdge = ground.filter(({ x, y }) =>
    [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => isThicket(x + dx, y + dy)))
  );
  /** Tiles that a bush's picture lies over, where nothing smaller would be seen. */
  const underBush = new Set<number>();
  const under = (tile: TileType, x: number, y: number) =>
    tilesUnder(tile, x, y).map((at) => at.y * width + at.x);
  plant(rng, kind.bushes, ground, (x, y, tile) => {
    if (!spaced.isClear(x, y) || touchesThicket(isThicket, tile, x, y)) return false;
    if (hidesDoor(tile, x, y) || under(tile, x, y).some((at) => underBush.has(at))) return false;
    if (!plot.solid(x, y, tile)) return false;
    spaced.mark(x, y);
    under(tile, x, y).forEach((at) => underBush.add(at));
    return true;
  });
  // Trees that something can be gathered from, where they can be got at.
  plant(rng, WITHIN_REACH, atEdge, (x, y, tile) => {
    if (!spaced.isClear(x, y) || hidesDoor(tile, x, y)) return false;
    if (hiddenBy(tile, x, y, open) > MOST_HIDDEN_BY_ONE) return false;
    if (!plot.solid(x, y, tile)) return false;
    spaced.mark(x, y);
    return true;
  });
  let standingAlone = 0;
  for (let attempt = 0; attempt < OPEN_TREES * 8 && standingAlone < OPEN_TREES; attempt++) {
    if (trees + standingAlone >= MOST_TREES) break;
    const { x, y } = ground[Math.floor(rng() * ground.length)];
    const tree = species[Math.floor(rng() * species.length)];
    if (!spaced.isClear(x, y) || hidesDoor(tree, x, y)) continue;
    if (hiddenBy(tree, x, y, open) > MOST_HIDDEN_IN_OPEN) continue;
    if (!plot.solid(x, y, tree)) continue;
    spaced.mark(x, y, OPEN_TREES_APART);
    standingAlone++;
  }
  if (kind.fireflies) {
    plant(rng, [[TileType.FIREFLIES, kind.fireflies]], ground, plot.soft);
  }
  plant(rng, kind.ground, ground, (x, y, tile) => {
    if (touchesThicket(isThicket, tile, x, y)) return false;
    return !under(tile, x, y).some((at) => underBush.has(at)) && plot.soft(x, y, tile);
  });

  // --- Animals ----------------------------------------------------------------------------------
  const steps = grid.distancesFrom(FOREST_SPAWN);
  const standing: Position[] = [];
  steps.forEach((distance, i) => {
    if (distance >= ANIMALS_FROM) standing.push({ x: i % width, y: Math.floor(i / width) });
  });
  const den = lair && nearest(standing, lair);

  return {
    id: `forest_${seed}`,
    name: lair ? 'The Umbra Wolf’s Hollow' : grove ? 'The Edge of the Grove' : kind.name,
    width,
    height,
    grid: tiles,
    colorScheme: 'forest',
    ...(kind.darkness === undefined ? {} : { darkness: kind.darkness }),
    hasClouds: true,
    isRandom: true,
    spawnPoint: { ...FOREST_SPAWN },
    transitions,
    npcs: forestAnimals(
      rng,
      seed,
      depth,
      standing,
      den ?? (isWolfHollow(depth) ? standing[standing.length - 1] : null)
    ),
    backgroundTexture: {
      image: tileAssets.forest_floor_texture,
      gridSize: 4,
      seasons: ['spring', 'summer', 'autumn'],
    },
  };
}

/** Whether brambles across the trail to a dead end would shut that end off, and nothing else. */
function canOvergrow(grid: MineGrid, { middle, pass }: DeadEnd): boolean {
  if (pass.length === 0 || !grid.isFree(middle.x, middle.y)) return false;
  const before = pass.map(({ x, y }) => grid.tiles[y][x]);
  if (before.some((tile) => tile !== TileType.GRASS)) return false;
  for (const { x, y } of pass) grid.put(x, y, TileType.BRAMBLES);
  const fromStart = grid.distancesFrom(FOREST_SPAWN);
  const inside = grid.distancesFrom(middle);
  const reached = (steps: Int16Array) => steps.reduce((sum, step) => sum + (step >= 0 ? 1 : 0), 0);
  // A handful of tiles: one widening and the bit of trail to it.
  pass.forEach(({ x, y }, i) => grid.put(x, y, before[i]));
  return fromStart[middle.y * grid.width + middle.x] < 0 && reached(inside) < 30;
}

/** The shortest walk from the way in, from its far end back. */
function wayTo(grid: MineGrid, to: Position): Position[] {
  const steps = grid.distancesFrom(FOREST_SPAWN);
  const stepsAt = (x: number, y: number) =>
    x < 0 || y < 0 || x >= grid.width || y >= grid.height ? -1 : steps[y * grid.width + x];
  const way = [to];
  for (let here = to; stepsAt(here.x, here.y) > 0; ) {
    const ahead: Position[] = [
      { x: here.x - 1, y: here.y },
      { x: here.x, y: here.y - 1 },
      { x: here.x, y: here.y + 1 },
      { x: here.x + 1, y: here.y },
    ];
    // Turning whenever it can, rather than running dead straight and then turning once.
    const next = (way.length % 2 ? ahead : ahead.reverse()).find(
      ({ x, y }) => stepsAt(x, y) === stepsAt(here.x, here.y) - 1
    )!;
    way.push(next);
    here = next;
  }
  return way;
}

/** Thicket all round it, so a tree there leaves no gap that could be walked into. */
function isDeep(isThicket: (x: number, y: number) => boolean, x: number, y: number): boolean {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) if (!isThicket(x + dx, y + dy)) return false;
  }
  return true;
}

/** How much of the trail behind it a tree's picture covers. */
function hiddenBy(tree: TileType, x: number, y: number, open: boolean[][]): number {
  const sprite = metadataCache.getMetadata(tree);
  if (!sprite) return 0;
  // The outer edges of the pictures are empty.
  const margin = sprite.spriteWidth * 0.18;
  let hidden = 0;
  for (let ty = Math.ceil(y + sprite.offsetY + margin); ty < y; ty++) {
    const left = Math.round(x + sprite.offsetX + margin);
    for (let tx = left; tx < x + sprite.offsetX + sprite.spriteWidth - margin; tx++) {
      if (open[ty]?.[tx]) hidden++;
    }
  }
  return hidden;
}

/** Trees and bushes never stand side by side (tests/forestPlantSpacing.test.ts). */
function createSpacing(tiles: TileType[][]) {
  const blocked = new Set<number>();
  const width = tiles[0].length;
  const mark = (x: number, y: number, apart = 1) => {
    for (let dy = -apart; dy <= apart; dy++) {
      for (let dx = -apart; dx <= apart; dx++) blocked.add((y + dy) * width + x + dx);
    }
  };
  const standing = new Set([
    TileType.BRAMBLES,
    TileType.TREE_STUMP,
    TileType.BLUEBERRY_BUSH,
    TileType.DEAD_SPRUCE,
    TileType.FAIRY_OAK,
    TileType.BEE_HIVE,
  ]);
  tiles.forEach((row, y) => row.forEach((tile, x) => standing.has(tile) && mark(x, y)));
  return { mark, isClear: (x: number, y: number) => !blocked.has(y * width + x) };
}

/** Take turns between the kinds, so that the first does not use up all the room. */
function plant(
  rng: () => number,
  planting: Planting,
  spots: Position[],
  put: (x: number, y: number, tile: TileType) => boolean
): void {
  if (spots.length === 0) return;
  const left = planting.map(([, count]) => count);
  while (left.some((count) => count > 0)) {
    planting.forEach(([tile], i) => {
      if (left[i] <= 0) return;
      left[i]--;
      for (let attempt = 0; attempt < TRIES; attempt++) {
        const { x, y } = spots[Math.floor(rng() * spots.length)];
        if (put(x, y, tile)) return;
      }
    });
  }
}

function shuffle<T>(rng: () => number, list: T[]): void {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
}

const nearest = (spots: Position[], to: Position): Position | null =>
  spots.reduce<Position | null>(
    (best, at) =>
      !best || Math.hypot(at.x - to.x, at.y - to.y) < Math.hypot(best.x - to.x, best.y - to.y)
        ? at
        : best,
    null
  );
