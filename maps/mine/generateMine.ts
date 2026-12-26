/**
 * Builds a mine level: a maze (maze.ts), dressed to its theme (themes.ts).
 *
 * A pure function of `(seed, depth)`. Two players in `cave_<seed>` each build it
 * for themselves, so every choice must come from the seeded `rng` —
 * tests/proceduralDeterminism.test.ts scans this folder for anything else. What
 * a player has already dug out or beaten is laid on top afterwards, by
 * utils/mineProgress.ts.
 *
 * Everything solid goes down through `grid.tryPut`, which refuses anything that
 * would wall part of the level off. So every level can be walked from end to
 * end without a pickaxe, and whatever stands on a reachable tile can be reached.
 */
import {
  TileType,
  type MapDefinition,
  type NPC,
  type Position,
  type Transition,
} from '../../types';
import { MINING } from '../../constants';
import { MINE_ROCKS } from '../../data/mining';
import { gameState } from '../../GameState';
import { LAVA_SPAWN } from '../lava/levels';
import { createSeededRandom } from '../../utils/seededRandom';
import { createGoblinNPC } from '../../utils/npcs/mine/goblin';
import { createNigelNPC } from '../../utils/npcs/mine/nigel';
import { createMineCreature } from '../../utils/npcs/mine/creatures';
import { debugLog } from '../../utils/debugLog';
import { MAGIC_SHOP_SPAWN } from '../definitions/magicShop';
import { magicShopChance } from '../magicShopId';
import { isLiftLevel, LIFT_POSITION } from './lift';
import { CAVERN_TILES, cellOrigin, digMaze } from './maze';
import { doorwayOf, MineGrid } from './mineGrid';
import { mineLight } from './light';
import { isGoblinLevel, mazeSize, oreForDepth, themeForDepth } from './themes';

/** The way in, and where you arrive. The same on every level, so any map can link here. */
const WAY_IN: Position = { x: 1, y: 12 };
export const MINE_SPAWN: Position = { x: 4, y: 12 };
/** Where the lava levels drop the player when they take the goblin's passage. */

/** Creatures keep this far (in steps) from the way in, and from each other. */
const CREATURE_MIN_STEPS = 12;
const CREATURE_SPACING = 6;
const MAX_CREATURES = 4;
/** One rock or ore vein to about this many cells of maze. */
const CELLS_PER_ROCK = 2.4;
const CELLS_PER_ORE = 4.5;

export function generateRandomCave(
  seed: number = Date.now(),
  depth: number = gameState.getCaveDepth()
): MapDefinition {
  const rng = createSeededRandom(seed);
  const theme = themeForDepth(depth);
  const light = mineLight(seed, depth);
  const { cols, rows, caverns: cavernCount } = mazeSize(depth);
  const maze = digMaze(rng, cols, rows, cavernCount);
  const { width, height } = maze;

  const grid = new MineGrid(
    maze.open.map((row) => row.map((open) => (open ? TileType.MINE_FLOOR : TileType.MINE_WALL)))
  );
  const tiles = grid.tiles;
  const between = (min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
  const isFloor = (x: number, y: number) => tiles[y]?.[x] === TileType.MINE_FLOOR;
  const isRock = (x: number, y: number) => tiles[y]?.[x] === TileType.MINE_WALL;

  // --- Ways in and out ------------------------------------------------------
  const exitCell = cellOrigin(maze.exit);
  const wayDown: Position = { x: exitCell.x + 1, y: exitCell.y };
  grid.put(WAY_IN.x, WAY_IN.y, TileType.MINE_ENTRANCE);
  grid.put(wayDown.x, wayDown.y, TileType.MINE_ENTRANCE);
  const transitions: Transition[] = [
    {
      fromPosition: doorwayOf(WAY_IN),
      tileType: TileType.MINE_ENTRANCE,
      toMapId: 'village',
      toPosition: { x: 20, y: 4.5 }, // (20,4) clipped the mine entrance's solid rock tile at (20,3)
      label: 'Exit Cave',
    },
    {
      fromPosition: doorwayOf(wayDown),
      tileType: TileType.MINE_ENTRANCE,
      toMapId: 'RANDOM_CAVE',
      toPosition: { ...MINE_SPAWN },
      label: 'Deeper into Cave',
    },
  ];

  if (isLiftLevel(depth)) grid.put(LIFT_POSITION.x, LIFT_POSITION.y, TileType.MINE_LIFT);

  /** Kept clear: where you arrive, where Nigel stands, and in front of the way down. */
  const keepClear = (x: number, y: number) =>
    (x <= 7 && y >= 9 && y <= 15) ||
    (x >= exitCell.x - 1 && x <= exitCell.x + 3 && y >= exitCell.y - 1 && y <= exitCell.y + 3);

  // --- Walled-up veins: treasure behind a cracked wall ---------------------------------
  // Chosen now so nothing else is put there, but only walled up at the end: until
  // then `tryPut` counts them as somewhere that has to stay reachable.
  const deadEnds = [...maze.deadEnds];
  for (let i = deadEnds.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deadEnds[i], deadEnds[j]] = [deadEnds[j], deadEnds[i]];
  }
  const vaults = deadEnds
    .filter(({ doorway }) => !doorway.some(({ x, y }) => keepClear(x, y)))
    .slice(0, depth <= 1 ? 1 : 2)
    .map(({ cell, doorway }) => ({ ...cellOrigin(cell), doorway }));
  const inVault = (x: number, y: number) =>
    vaults.some(
      (vault) =>
        (x >= vault.x && x < vault.x + 3 && y >= vault.y && y < vault.y + 3) ||
        vault.doorway.some((tile) => tile.x === x && tile.y === y)
    );

  // --- Caverns ----------------------------------------------------------------
  // The goblin gets the last cavern to itself, with room for its passage.
  const denIndex = isGoblinLevel(depth) ? maze.caverns.length - 1 : -1;
  maze.caverns.forEach((cavern, i) => {
    if (i === denIndex || theme.centrepieces.length === 0) return;
    const piece = theme.centrepieces[Math.floor(rng() * theme.centrepieces.length)];
    const size =
      piece === TileType.MINE_CRYSTAL_LG ? 6 : piece === TileType.MINE_CRYSTAL_MD ? 4 : 5;
    const inset = Math.floor((CAVERN_TILES - size) / 2);
    grid.tryPut(cavern.x + inset, cavern.y + inset, piece, MINE_SPAWN);
  });

  // --- Scattered things ---------------------------------------------------------
  const inDen = (x: number, y: number) => {
    const den = maze.caverns[denIndex];
    return (
      !!den && x >= den.x && x < den.x + CAVERN_TILES && y >= den.y && y < den.y + CAVERN_TILES
    );
  };
  const scatter = (
    count: number,
    tile: () => TileType,
    fits: (x: number, y: number) => boolean
  ) => {
    let placed = 0;
    for (let attempt = 0; attempt < count * 25 && placed < count; attempt++) {
      const x = between(1, width - 2);
      const y = between(1, height - 2);
      if (!isFloor(x, y) || !grid.isFree(x, y)) continue;
      if (keepClear(x, y) || inDen(x, y) || inVault(x, y) || !fits(x, y)) continue;
      if (grid.tryPut(x, y, tile(), MINE_SPAWN)) placed++;
    }
  };
  // Drawn two tiles square from this corner, so it needs that much floor.
  const roomForSmall = (x: number, y: number) =>
    [0, 1].every((dy) =>
      [0, 1].every((dx) => isFloor(x + dx, y + dy) && !keepClear(x + dx, y + dy))
    );
  // Against a wall, so there are always two clear tiles to walk past on.
  const againstWall = (x: number, y: number) =>
    isRock(x - 1, y) || isRock(x + 1, y) || isRock(x, y - 1) || isRock(x, y + 1);
  const cells = cols * rows;

  scatter(theme.smallLakes, () => TileType.CAVE_LAKE_SM, roomForSmall);
  scatter(theme.smallColumns, () => TileType.STONE_COLUMN_SM, roomForSmall);
  scatter(theme.smallCrystals, () => TileType.MINE_CRYSTAL_SM, roomForSmall);
  scatter(Math.round(cells / CELLS_PER_ORE), () => oreForDepth(depth, rng()), againstWall);
  scatter(Math.round(cells / CELLS_PER_ROCK), () => TileType.CAVE_ROCK, againstWall);
  scatter(
    theme.mushrooms,
    () => TileType.CAVE_MUSHROOM,
    () => true
  );
  scatter(1, () => (rng() < 0.05 ? TileType.WELL : TileType.MINE_FLOOR), roomForSmall);

  // --- Light: always one at the way down, so it shows from a distance --------------
  grid.put(exitCell.x, exitCell.y + 2, TileType.WALL_TORCH);
  grid.put(1, 9, TileType.WALL_TORCH);
  const torches: Position[] = [];
  scatter(
    light.lanterns - 2,
    () => TileType.WALL_TORCH,
    (x, y) => {
      if (!againstWall(x, y) || torches.some((t) => Math.hypot(t.x - x, t.y - y) < 7)) return false;
      torches.push({ x, y });
      return true;
    }
  );

  // --- The magic shop: only deep down, and rare even there ----------------------------
  if (rng() < magicShopChance(depth)) {
    let door: Position | null = null;
    scatter(
      1,
      () => TileType.SHOP_DOOR,
      (x, y) => {
        if (!isRock(x, y - 1)) return false;
        door = { x, y };
        return true;
      }
    );
    if (door) {
      transitions.push({
        fromPosition: door,
        tileType: TileType.SHOP_DOOR,
        toMapId: 'RANDOM_SHOP',
        toPosition: MAGIC_SHOP_SPAWN,
        label: 'To Shop',
      });
    }
  }

  for (const { x, y } of vaults) {
    // Better ore than this depth usually offers.
    grid.tryPut(x, y, oreForDepth(depth + 3, rng()), MINE_SPAWN);
    grid.tryPut(x + 2, y, oreForDepth(depth + 3, rng()), MINE_SPAWN);
    grid.tryPut(x, y + 2, oreForDepth(depth, rng()), MINE_SPAWN);
  }
  // Something put down later can stand on the only spot a rock was reached from.
  const walkable = grid.distancesFrom(MINE_SPAWN);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!MINE_ROCKS.has(tiles[y][x])) continue;
      if (!grid.withinReach(x, y, MINING.REACH, walkable)) grid.put(x, y, TileType.MINE_FLOOR);
    }
  }
  for (const { doorway } of vaults) {
    for (const tile of doorway) grid.put(tile.x, tile.y, TileType.CRACKED_WALL);
  }

  // --- Who lives here --------------------------------------------------------------------
  const npcs: NPC[] = [];
  // Nigel sells tools just inside the first cave, in the part kept clear.
  if (depth <= 1) npcs.push(createNigelNPC({ x: MINE_SPAWN.x + 2, y: MINE_SPAWN.y - 2 }));

  const centreOf = ({ x, y }: Position): Position => ({ x: x + 0.5, y: y + 0.5 });

  // A goblin whose passage is open has been beaten in this cave. The cave keeps
  // its seed all day, so without this every visit was a rematch for nothing.
  const passage = gameState.getLavaEntrance(`cave_${seed}`);
  if (isGoblinLevel(depth) && !passage) {
    const den = maze.caverns[denIndex] ?? exitCell;
    const lair = grid.nearestReachable({ x: den.x + 3, y: den.y + 3 }, MINE_SPAWN) ?? MINE_SPAWN;
    npcs.push(createGoblinNPC(`goblin_depth_${depth}_${seed}`, centreOf(lair)));
    debugLog('Cave', `⚔️ Goblin spawned at depth ${depth} (${lair.x}, ${lair.y})`);
  }

  const steps = grid.distancesFrom(MINE_SPAWN);
  const homes: Position[] = [];
  const creatureCount = Math.min(MAX_CREATURES, 1 + Math.floor(depth / 2));
  for (let attempt = 0; attempt < 300 && homes.length < creatureCount; attempt++) {
    const home = { x: between(1, width - 2), y: between(1, height - 2) };
    if (steps[home.y * width + home.x] < CREATURE_MIN_STEPS || !isFloor(home.x, home.y)) continue;
    if (keepClear(home.x, home.y) || inDen(home.x, home.y)) continue;
    if (homes.some((o) => Math.hypot(o.x - home.x, o.y - home.y) < CREATURE_SPACING)) continue;
    const kind = theme.creatures[Math.floor(rng() * theme.creatures.length)];
    npcs.push(createMineCreature(kind, `${kind}_${seed}_${homes.length}`, centreOf(home)));
    homes.push(home);
  }

  // --- The goblin's passage, if it has been opened ---------------------------------------
  if (passage) {
    // One saved before the mines were mazes may now be inside solid rock.
    const buried = tiles[passage.y]?.[passage.x] === undefined || isRock(passage.x, passage.y);
    const spot = (buried && grid.roomForPassage(passage, MINE_SPAWN)) || passage;
    if (tiles[spot.y]?.[spot.x] !== undefined) {
      grid.put(spot.x, spot.y, TileType.MINE_ENTRANCE);
      transitions.push({
        fromPosition: doorwayOf(spot),
        tileType: TileType.MINE_ENTRANCE,
        toMapId: 'RANDOM_LAVA',
        toPosition: { ...LAVA_SPAWN },
        label: 'Enter Lava Levels',
      });
      debugLog('Cave', `Restored lava entrance at (${spot.x}, ${spot.y}) for cave_${seed}`);
    }
  }

  return {
    id: `cave_${seed}`,
    name: `${theme.name}, Level ${Math.max(1, depth)}`,
    width,
    height,
    grid: tiles,
    colorScheme: 'cave',
    darkness: light.darkness,
    isRandom: true,
    spawnPoint: { ...MINE_SPAWN },
    transitions,
    npcs,
  };
}
