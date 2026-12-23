/**
 * The lava levels: islands of cooled rock in a molten sea, joined by bridges.
 *
 * The same maze as the mines decides which islands are joined, so there are
 * wrong turns, dead ends and loops. A big island in the middle has the level's
 * Lava Leap stage, and the bridges to the way deeper stay under the lava until
 * it is finished (utils/lavaProgress.ts raises them, per player).
 *
 * A pure function of `(seed, depth)`: two players in `lava_<seed>` each build it
 * for themselves.
 */
import {
  TileType,
  type MapDefinition,
  type NPC,
  type Position,
  type Transition,
} from '../../types';
import { createLavaFrogWorkerNPC } from '../../utils/npcs/mine/lavaFrogWorker';
import { createLavaLeapGuide } from '../../utils/npcs/mine/lavaLeapGuide';
import { createSeededRandom } from '../../utils/seededRandom';
import { CAVERN_CELLS, digMaze, type Cell } from '../mine/maze';
import { MINE_SPAWN } from '../mine/generateMine';
import { doorwayOf, MineGrid } from '../mine/mineGrid';
import {
  LAVA_SPAWN,
  LAVA_WAY_IN,
  lavaDarkness,
  lavaLevelName,
  lavaMazeSize,
  leadsToLair,
  stageForDepth,
  stageQuest,
} from './levels';

/** Tiles across an island, and across the lava between two of them. */
const ISLAND = 4;
const CHANNEL = 2;
const PITCH = ISLAND + CHANNEL;
/** Lava around the outside. */
const SHORE = 2;
/** Bridges are two tiles wide, in the middle of an island's side. */
const BRIDGE_INSET = 1;
const BIG_ISLAND = CAVERN_CELLS * PITCH - CHANNEL;

const TREASURE_CHANCE = 0.75;
const TRIALS_CHANCE = 0.1;
const MAX_WORKERS = 3;
const WORKER_NAMES = ['Molten', 'Scoria', 'Pumice', 'Basalt', 'Igneous', 'Flint'];
const TRIALS_SPAWN: Position = { x: 3, y: 7 };
const LAIR_SPAWN: Position = { x: 3, y: 15 };

const originOf = ({ col, row }: Cell): Position => ({
  x: SHORE + col * PITCH,
  y: SHORE + row * PITCH,
});
const sameCell = (a: Cell, b: Cell) => a.col === b.col && a.row === b.row;

export function generateLavaMap(seed: number, depth = 1): MapDefinition {
  const rng = createSeededRandom(seed);
  const { cols, rows, caverns } = lavaMazeSize(depth);
  const maze = digMaze(rng, cols, rows, caverns);
  const width = cols * PITCH - CHANNEL + SHORE * 2;
  const height = rows * PITCH - CHANNEL + SHORE * 2;
  const tiles = Array.from({ length: height }, () =>
    Array<TileType>(width).fill(TileType.LAVA_SEA)
  );

  // --- Islands and bridges ------------------------------------------------------
  /** A square of rock without its corners, which would look like a paving slab. */
  const island = ({ x, y }: Position, size: number) => {
    for (let dy = 0; dy < size; dy++) {
      for (let dx = 0; dx < size; dx++) {
        const corner = (dx === 0 || dx === size - 1) && (dy === 0 || dy === size - 1);
        if (!corner) tiles[y + dy][x + dx] = TileType.LAVA_ROCK;
      }
    }
  };
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) island(originOf({ col, row }), ISLAND);
  }
  const bigIslandOf = (cell: Cell) =>
    maze.cavernCells.findIndex(
      ({ col, row }) =>
        cell.col >= col &&
        cell.col < col + CAVERN_CELLS &&
        cell.row >= row &&
        cell.row < row + CAVERN_CELLS
    );
  for (const cell of maze.cavernCells) island(originOf(cell), BIG_ISLAND);

  const ways = new Map<string, number>();
  const countWay = ({ col, row }: Cell) =>
    ways.set(`${col},${row}`, (ways.get(`${col},${row}`) ?? 0) + 1);
  for (const { from, to } of maze.links) {
    if (bigIslandOf(from) >= 0 && bigIslandOf(from) === bigIslandOf(to)) continue;
    countWay(from);
    countWay(to);
    const locked = sameCell(from, maze.exit) || sameCell(to, maze.exit);
    const { x, y } = originOf(from);
    const across = to.col > from.col;
    for (let along = 0; along < CHANNEL; along++) {
      for (let side = 0; side < 2; side++) {
        const bx = across ? x + ISLAND + along : x + BRIDGE_INSET + side;
        const by = across ? y + BRIDGE_INSET + side : y + ISLAND + along;
        tiles[by][bx] = locked ? TileType.LAVA_BRIDGE_SUNK : TileType.LAVA_BRIDGE;
      }
    }
  }
  const grid = new MineGrid(tiles);

  // --- Ways in and out ------------------------------------------------------------
  const exit = originOf(maze.exit);
  const wayDeeper: Position = { x: exit.x + 1, y: exit.y };
  grid.put(LAVA_WAY_IN.x, LAVA_WAY_IN.y, TileType.MINE_ENTRANCE);
  grid.put(wayDeeper.x, wayDeeper.y, TileType.MINE_ENTRANCE);
  const stage = stageForDepth(depth);
  const lair = leadsToLair(depth);
  const transitions: Transition[] = [
    {
      fromPosition: doorwayOf(LAVA_WAY_IN),
      tileType: TileType.MINE_ENTRANCE,
      toMapId: 'RANDOM_CAVE_RETURN',
      toPosition: { ...MINE_SPAWN },
      label: 'Back to the Mines',
    },
    {
      fromPosition: doorwayOf(wayDeeper),
      tileType: TileType.MINE_ENTRANCE,
      toMapId: lair ? 'king_lava_frog_lair' : 'RANDOM_LAVA',
      toPosition: lair ? { ...LAIR_SPAWN } : { ...LAVA_SPAWN },
      label: lair ? 'Something stirs in the heat...' : 'Deeper into Lava',
      // The bridge is what keeps you out; this is for a map saved before it sank.
      requiresQuest: stageQuest(stage),
      requiresQuestStage: 1,
      blockedMessage: 'Cinder has not raised the bridge yet. Finish this level’s cave first.',
    },
  ];

  // --- The stage: the big island that takes longest to walk to --------------------------
  const steps = grid.distancesFrom(LAVA_SPAWN);
  const middle = (cell: Cell): Position => {
    const { x, y } = originOf(cell);
    return { x: x + BIG_ISLAND / 2, y: y + BIG_ISLAND / 2 };
  };
  const stepsTo = (cell: Cell) => {
    const { x, y } = middle(cell);
    return steps[y * width + x];
  };
  const [stageCell, ...otherBig] = maze.cavernCells
    .slice(1)
    .sort((a, b) => stepsTo(b) - stepsTo(a));
  const stageAt = originOf(stageCell);
  const cave: Position = { x: stageAt.x + 4, y: stageAt.y + 2 };
  grid.put(cave.x, cave.y, TileType.LAVA_LEAP_CAVE);
  const npcs: NPC[] = [
    createLavaLeapGuide(`lava_leap_guide_${seed}`, { x: cave.x + 3.5, y: cave.y + 2.5 }, stage),
  ];

  // --- Lava pools: somewhere to sift for phoenix ash ----------------------------------------
  for (const cell of otherBig) {
    const { x, y } = originOf(cell);
    grid.put(x + 2, y + 2, TileType.LAVA_LAKE_MD);
  }
  const small: Cell[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const cell = { col, row };
      if (bigIslandOf(cell) < 0 && !sameCell(cell, maze.exit)) small.push(cell);
    }
  }
  const deadEnds = small.filter(({ col, row }) => ways.get(`${col},${row}`) === 1);
  // Now and then one dead end is a door to the wizard's trials.
  const trials = rng() < TRIALS_CHANCE ? deadEnds.find((cell) => !hasBridgeAbove(cell)) : undefined;
  function hasBridgeAbove(cell: Cell): boolean {
    return maze.links.some(
      ({ from, to }) => sameCell(to, cell) && from.col === cell.col && from.row === cell.row - 1
    );
  }
  if (trials) {
    const { x, y } = originOf(trials);
    const door = { x: x + 1, y };
    grid.put(door.x, door.y, TileType.MINE_ENTRANCE);
    transitions.push({
      fromPosition: doorwayOf(door),
      tileType: TileType.MINE_ENTRANCE,
      toMapId: 'wizard_trials',
      toPosition: { ...TRIALS_SPAWN },
      label: 'A strange glow beckons...',
    });
  }
  const used = new Set<Cell>(trials ? [trials] : []);
  for (const cell of deadEnds) {
    if (used.has(cell) || rng() > TREASURE_CHANCE) continue;
    const { x, y } = originOf(cell);
    grid.put(x + 1, y + 1, TileType.LAVA_LAKE_SM);
    used.add(cell);
  }

  // --- Frogs on their way to work -------------------------------------------------------------
  const free = small.filter((cell) => !used.has(cell));
  const workers = 1 + Math.floor(rng() * MAX_WORKERS);
  for (let i = 0; i < workers && free.length > 0; i++) {
    const [cell] = free.splice(Math.floor(rng() * free.length), 1);
    const { x, y } = originOf(cell);
    npcs.push(
      createLavaFrogWorkerNPC(
        `lava_frog_worker_${seed}_${i}`,
        { x: x + ISLAND / 2, y: y + ISLAND / 2 },
        WORKER_NAMES[Math.floor(rng() * WORKER_NAMES.length)]
      )
    );
  }

  return {
    id: `lava_${seed}`,
    name: lavaLevelName(depth),
    width,
    height,
    grid: tiles,
    colorScheme: 'lava',
    lavaDarkness: lavaDarkness(seed, depth),
    isRandom: true,
    spawnPoint: { ...LAVA_SPAWN },
    transitions,
    npcs,
  };
}
