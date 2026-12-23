/**
 * The tunnels of a mine level, before anything is put in them.
 *
 * A maze of cells three tiles wide with one tile of rock between them: wide
 * enough to steer through with a thumb, narrow enough to lose your bearings.
 * Some dead ends are knocked through into loops so a wrong turn is not always a
 * walk back, and a few 2×2 blocks of cells are hollowed out into caverns.
 *
 * Pure and seeded: the same `rng` always digs the same maze, which two players
 * in one cave depend on.
 */
import type { Position } from '../../types';

/** Three tiles of tunnel and one of rock. */
export const CELL = 4;
/** Caverns are this many cells across and down. */
export const CAVERN_CELLS = 2;
export const CAVERN_TILES = CAVERN_CELLS * CELL - 1;
/** Share of dead ends opened into loops. */
const LOOP_CHANCE = 0.45;
/** The way in is always the cavern covering these rows, so its position never depends on the depth. */
const ENTRY_ROW = 2;

export interface Cell {
  col: number;
  row: number;
}

export interface Maze {
  width: number;
  height: number;
  /** open[y][x] is true where there is tunnel rather than rock. */
  open: boolean[][];
  /** Top-left tile of each cavern, not counting the one at the way in. */
  caverns: Position[];
  /** Tunnel cells with a single way in, and the rock tiles that would close it. */
  deadEnds: Array<{ cell: Cell; doorway: Position[] }>;
  /** The cell the way down is in: a long walk from the way in. */
  exit: Cell;
  /** Every pair of neighbouring cells with a way between them, right or down from `from`. */
  links: Array<{ from: Cell; to: Cell }>;
  /** Top-left cell of each cavern, the one at the way in first. */
  cavernCells: Cell[];
}

export const cellOrigin = ({ col, row }: Cell): Position => ({
  x: col * CELL + 1,
  y: row * CELL + 1,
});

const DIRECTIONS = [
  { dc: 0, dr: -1 },
  { dc: 1, dr: 0 },
  { dc: 0, dr: 1 },
  { dc: -1, dr: 0 },
] as const;

export function digMaze(rng: () => number, cols: number, rows: number, cavernCount: number): Maze {
  const index = (c: number, r: number) => r * cols + c;
  const inside = (c: number, r: number) => c >= 0 && r >= 0 && c < cols && r < rows;
  const joined = new Set<string>();
  const key = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  const join = (a: number, b: number) => joined.add(key(a, b));
  const pick = <T>(list: readonly T[]): T => list[Math.floor(rng() * list.length)];

  // Dig until every cell has been visited, backing up from each dead end.
  const visited = new Set<number>([index(0, ENTRY_ROW)]);
  const path: Cell[] = [{ col: 0, row: ENTRY_ROW }];
  while (path.length > 0) {
    const { col, row } = path[path.length - 1];
    const ahead = DIRECTIONS.map(({ dc, dr }) => ({ col: col + dc, row: row + dr })).filter(
      (next) => inside(next.col, next.row) && !visited.has(index(next.col, next.row))
    );
    if (ahead.length === 0) {
      path.pop();
      continue;
    }
    const next = pick(ahead);
    join(index(col, row), index(next.col, next.row));
    visited.add(index(next.col, next.row));
    path.push(next);
  }

  // Hollow out the caverns, the way in first.
  const inCavern = new Set<number>();
  const hollow = (col: number, row: number) => {
    for (let r = row; r < row + CAVERN_CELLS; r++) {
      for (let c = col; c < col + CAVERN_CELLS; c++) {
        inCavern.add(index(c, r));
        if (c + 1 < col + CAVERN_CELLS) join(index(c, r), index(c + 1, r));
        if (r + 1 < row + CAVERN_CELLS) join(index(c, r), index(c, r + 1));
      }
    }
  };
  hollow(0, ENTRY_ROW);
  const cavernCells: Cell[] = [];
  for (let attempt = 0; attempt < 60 && cavernCells.length < cavernCount; attempt++) {
    const col = 2 + Math.floor(rng() * (cols - 1 - CAVERN_CELLS));
    const row = Math.floor(rng() * (rows - CAVERN_CELLS + 1));
    if (!inside(col + 1, row + 1)) continue;
    // One cell apart, so two caverns never run into each other.
    const crowded = cavernCells.some(
      (other) =>
        Math.abs(other.col - col) <= CAVERN_CELLS && Math.abs(other.row - row) <= CAVERN_CELLS
    );
    if (crowded) continue;
    hollow(col, row);
    cavernCells.push({ col, row });
  }

  const waysOut = (c: number, r: number) =>
    DIRECTIONS.filter(
      ({ dc, dr }) => inside(c + dc, r + dr) && joined.has(key(index(c, r), index(c + dc, r + dr)))
    );

  // The way down: the tunnel cell furthest from the way in whose top wall is
  // whole, because the entrance is drawn against it.
  const steps = new Map<number, number>([[index(0, ENTRY_ROW), 0]]);
  const queue: Cell[] = [{ col: 0, row: ENTRY_ROW }];
  for (let head = 0; head < queue.length; head++) {
    const { col, row } = queue[head];
    for (const { dc, dr } of waysOut(col, row)) {
      if (steps.has(index(col + dc, row + dr))) continue;
      steps.set(index(col + dc, row + dr), steps.get(index(col, row))! + 1);
      queue.push({ col: col + dc, row: row + dr });
    }
  }
  const exit = queue
    .filter(({ col, row }) => !inCavern.has(index(col, row)))
    .filter(({ col, row }) => !waysOut(col, row).some(({ dr }) => dr === -1))
    .reduce((best, cell) =>
      steps.get(index(cell.col, cell.row))! > steps.get(index(best.col, best.row))! ? cell : best
    );
  const isExit = (c: number, r: number) => c === exit.col && r === exit.row;

  // Knock some dead ends through. Never into the way down: it stays a find.
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (isExit(col, row) || waysOut(col, row).length !== 1 || rng() > LOOP_CHANCE) continue;
      const walls = DIRECTIONS.filter(
        ({ dc, dr }) =>
          inside(col + dc, row + dr) &&
          !isExit(col + dc, row + dr) &&
          !joined.has(key(index(col, row), index(col + dc, row + dr)))
      );
      if (walls.length === 0) continue;
      const { dc, dr } = pick(walls);
      join(index(col, row), index(col + dc, row + dr));
    }
  }

  // Turn cells into tiles.
  const width = cols * CELL + 1;
  const height = rows * CELL + 1;
  const open = Array.from({ length: height }, () => Array<boolean>(width).fill(false));
  /** The three rock tiles between a cell and its neighbour. */
  const wallBetween = (c: number, r: number, dc: number, dr: number): Position[] => {
    const { x, y } = cellOrigin({ col: c, row: r });
    return [0, 1, 2].map((i) =>
      dc !== 0 ? { x: dc > 0 ? x + 3 : x - 1, y: y + i } : { x: x + i, y: dr > 0 ? y + 3 : y - 1 }
    );
  };
  const deadEnds: Maze['deadEnds'] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const { x, y } = cellOrigin({ col, row });
      for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) open[y + dy][x + dx] = true;
      const ways = waysOut(col, row);
      for (const { dc, dr } of ways) {
        for (const tile of wallBetween(col, row, dc, dr)) open[tile.y][tile.x] = true;
      }
      if (ways.length === 1 && !isExit(col, row) && !inCavern.has(index(col, row))) {
        deadEnds.push({
          cell: { col, row },
          doorway: wallBetween(col, row, ways[0].dc, ways[0].dr),
        });
      }
    }
  }
  // The pillar in the middle of each cavern.
  for (const { col, row } of [{ col: 0, row: ENTRY_ROW }, ...cavernCells]) {
    open[(row + 1) * CELL][(col + 1) * CELL] = true;
  }

  const links: Maze['links'] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      for (const { dc, dr } of waysOut(col, row)) {
        if (dc + dr > 0) links.push({ from: { col, row }, to: { col: col + dc, row: row + dr } });
      }
    }
  }

  return {
    width,
    height,
    open,
    caverns: cavernCells.map(cellOrigin),
    deadEnds,
    exit,
    links,
    cavernCells: [{ col: 0, row: ENTRY_ROW }, ...cavernCells],
  };
}
