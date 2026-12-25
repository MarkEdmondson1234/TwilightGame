/**
 * Where you can walk in a stretch of forest: open wood, with thickets here and
 * there to wander round, and a few glades tucked away behind them.
 *
 * It starts from the mines' maze, which makes sure that everywhere joins up, and then
 * opens most of what the maze left closed. A forest is for wandering in, not for
 * getting lost in, so keep it loose: OPENED and the widths are what decide that.
 */
import type { Position } from '../../types';
import { CAVERN_CELLS, digMaze, type Cell } from '../mine/maze';

/** Tiles from one cell of the maze to the next. */
const PITCH = { x: 6.4, y: 5.8 };
/** Middle of the first cell. The way in is on row 2, which puts it level with FOREST_SPAWN. */
const FIRST = { x: 4.5, y: 3.9 };
const EDGE = { x: 4, y: 3.4 };
/** Furthest a widening is moved out of line. */
const STRAY = 0.7;
/** Radius of the open ground round each cell, and of the ways between them: from, and up to this much more. */
const WIDENING = { from: 1.8, more: 1.1 };
const TRAIL = { from: 1.5, more: 0.9 };
/** A hidden glade is small, with one narrow way in that brambles can close. */
const GLADE = { radius: 1.6, trail: 1.25, most: 3 };
/** Share of the ways the maze left closed that are opened after all. */
const OPENED = 0.45;
/** Tiles. A smaller scrap of thicket than this is just open ground. */
const SMALLEST_THICKET = 7;
/** How far a trail bends to one side on its way. */
const BEND = 1.1;
export const CLEARING = 4.6;
const ENTRY_CLEARING = 4.2;

export interface Clearing {
  /** Tile in the middle of it. */
  middle: Position;
  cell: Cell;
}

export interface DeadEnd {
  /** Tile in the middle of it. */
  middle: Position;
  /** The open tiles across the one narrow trail that leads there. */
  pass: Position[];
}

export interface GroundPlan {
  width: number;
  height: number;
  /** open[y][x] is true where there is ground rather than thicket. */
  open: boolean[][];
  /** Not counting the one you arrive in. */
  clearings: Clearing[];
  deadEnds: DeadEnd[];
  /** On the edge of the map. */
  wayOn: Position;
  carve: (at: Position, radius: number) => void;
}

export function planGround(
  rng: () => number,
  size: { cols: number; rows: number; clearings: number },
  /** Gates in the top and bottom edges, which need a trail to them. */
  gates: Position[]
): GroundPlan {
  const { cols, rows } = size;
  const width = Math.round(EDGE.x * 2 + PITCH.x * (cols - 1) + 0.4);
  const height = Math.round(EDGE.y * 2 + PITCH.y * (rows - 1));
  const maze = digMaze(rng, cols, rows, size.clearings);
  const open = Array.from({ length: height }, () => Array<boolean>(width).fill(false));

  const carve = (at: Position, radius: number) => {
    for (let y = Math.floor(at.y - radius); y <= at.y + radius; y++) {
      for (let x = Math.floor(at.x - radius); x <= at.x + radius; x++) {
        if (x < 1 || y < 1 || x >= width - 1 || y >= height - 1) continue;
        if (Math.hypot(x + 0.5 - at.x, y + 0.5 - at.y) <= radius) open[y][x] = true;
      }
    }
  };
  /** A path from a to b that bows to one side. */
  const trail = (a: Position, b: Position, bend: number, radius: number) => {
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const side = { x: -(b.y - a.y) / length, y: (b.x - a.x) / length };
    const at = (t: number): Position => ({
      x: a.x + (b.x - a.x) * t + side.x * bend * Math.sin(Math.PI * t),
      y: a.y + (b.y - a.y) * t + side.y * bend * Math.sin(Math.PI * t),
    });
    const steps = Math.ceil(length * 2);
    for (let i = 0; i <= steps; i++) carve(at(i / steps), radius);
    return at(0.5);
  };

  const keyOf = ({ col, row }: Cell) => row * cols + col;
  const inClearing = new Map<number, number>();
  maze.cavernCells.forEach(({ col, row }, i) => {
    for (let r = row; r < row + CAVERN_CELLS; r++) {
      for (let c = col; c < col + CAVERN_CELLS; c++) inClearing.set(keyOf({ col: c, row: r }), i);
    }
  });
  const nodes: Position[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const still = inClearing.get(keyOf({ col, row })) === 0;
      const stray = () => (still ? 0 : (rng() * 2 - 1) * STRAY);
      nodes.push({ x: FIRST.x + col * PITCH.x + stray(), y: FIRST.y + row * PITCH.y + stray() });
    }
  }

  // --- What joins to what ------------------------------------------------------------
  const taken = new Set<number>();
  const gateCells = gates.map((gate) => {
    const row = gate.y < height / 2 ? 0 : rows - 1;
    const cell = keyOf({ col: Math.round((gate.x + 0.5 - FIRST.x) / PITCH.x), row });
    taken.add(cell);
    return cell;
  });
  const joins = maze.links.map(({ from, to }) => [keyOf(from), keyOf(to)] as const);
  const joined = new Set(joins.map(([a, b]) => `${a}-${b}`));
  const waysTo = (cell: number) => joins.filter(([a, b]) => a === cell || b === cell).length;
  const glades = new Set<number>();
  const tucked = nodes
    .map((_, cell) => cell)
    .filter((cell) => !taken.has(cell) && !inClearing.has(cell) && waysTo(cell) === 1);
  while (tucked.length > 0 && glades.size < GLADE.most) {
    glades.add(tucked.splice(Math.floor(rng() * tucked.length), 1)[0]);
  }
  nodes.forEach((_, cell) => {
    const right = (cell + 1) % cols === 0 ? null : cell + 1;
    const below = cell + cols < nodes.length ? cell + cols : null;
    for (const next of [right, below]) {
      if (next === null || joined.has(`${cell}-${next}`)) continue;
      if (glades.has(cell) || glades.has(next) || rng() > OPENED) continue;
      joins.push([cell, next]);
    }
  });

  // --- Widenings, clearings and the trails between them ---------------------------
  const wide = ({ from, more }: { from: number; more: number }) => from + rng() * more;
  nodes.forEach((node, cell) => carve(node, glades.has(cell) ? GLADE.radius : wide(WIDENING)));
  const middles = maze.cavernCells.map(({ col, row }) => ({
    x: FIRST.x + (col + 0.5) * PITCH.x,
    y: FIRST.y + (row + 0.5) * PITCH.y,
  }));
  middles.forEach((middle, i) => carve(middle, i === 0 ? ENTRY_CLEARING : CLEARING));

  /** Halfway along the way in to each glade. */
  const wayIn = new Map<number, Position>();
  const neighbours = new Map<number, number[]>();
  for (const [a, b] of joins) {
    neighbours.set(a, [...(neighbours.get(a) ?? []), b]);
    neighbours.set(b, [...(neighbours.get(b) ?? []), a]);
    const glade = [a, b].find((cell) => glades.has(cell));
    const width = glade === undefined ? wide(TRAIL) : GLADE.trail;
    const halfway = trail(nodes[a], nodes[b], (rng() * 2 - 1) * BEND, width);
    if (glade !== undefined) wayIn.set(glade, halfway);
  }

  // --- Ways out -------------------------------------------------------------------
  // From the village: level with the first widening, right to the edge.
  trail({ x: 1.5, y: 15.5 }, nodes[keyOf({ col: 0, row: 2 })], 0, TRAIL.from);
  gates.forEach((gate, i) =>
    trail({ x: gate.x + 0.5, y: gate.y + 0.5 }, nodes[gateCells[i]], 0, TRAIL.from)
  );

  // Onwards: from whichever cell along the far edges is the longest walk away.
  const steps = new Map<number, number>([[keyOf({ col: 0, row: 2 }), 0]]);
  const queue = [...steps.keys()];
  for (let head = 0; head < queue.length; head++) {
    for (const next of neighbours.get(queue[head]) ?? []) {
      if (steps.has(next)) continue;
      steps.set(next, steps.get(queue[head])! + 1);
      queue.push(next);
    }
  }
  const far: Array<{ cell: number; at: Position }> = [];
  for (const cell of queue) {
    const col = cell % cols;
    const row = (cell - col) / cols;
    const { x, y } = nodes[cell];
    if (taken.has(cell) || glades.has(cell)) continue;
    if (col === cols - 1) far.push({ cell, at: { x: width - 2, y: Math.floor(y) } });
    else if (col < cols / 2 || gates.length > 0) continue;
    else if (row === 0) far.push({ cell, at: { x: Math.floor(x), y: 1 } });
    else if (row === rows - 1) far.push({ cell, at: { x: Math.floor(x), y: height - 2 } });
  }
  const onwards = far.reduce((best, way) =>
    steps.get(way.cell)! > steps.get(best.cell)! ? way : best
  );
  trail(nodes[onwards.cell], { x: onwards.at.x + 0.5, y: onwards.at.y + 0.5 }, 0, TRAIL.from);
  clearScraps(open);

  // --- Dead ends --------------------------------------------------------------------
  const deadEnds: DeadEnd[] = [];
  for (const [cell, halfway] of wayIn) {
    const node = nodes[cell];
    const length = Math.hypot(halfway.x - node.x, halfway.y - node.y);
    const along = { x: (halfway.x - node.x) / length, y: (halfway.y - node.y) / length };
    const pass: Position[] = [];
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const dx = x + 0.5 - halfway.x;
        const dy = y + 0.5 - halfway.y;
        const forward = Math.abs(dx * along.x + dy * along.y);
        const sideways = Math.abs(dx * along.y - dy * along.x);
        if (open[y][x] && forward <= 0.72 && sideways <= GLADE.trail + 1) pass.push({ x, y });
      }
    }
    deadEnds.push({ middle: { x: Math.floor(node.x), y: Math.floor(node.y) }, pass });
  }

  return {
    width,
    height,
    open,
    clearings: middles.slice(1).map((middle, i) => ({
      middle: { x: Math.floor(middle.x), y: Math.floor(middle.y) },
      cell: maze.cavernCells[i + 1],
    })),
    deadEnds,
    wayOn: onwards.at,
    carve,
  };
}

/** Open up the bits of thicket too small to be worth walking round. */
function clearScraps(open: boolean[][]): void {
  const seen = open.map((row) => [...row]);
  for (let y = 0; y < open.length; y++) {
    for (let x = 0; x < open[y].length; x++) {
      if (seen[y][x]) continue;
      const scrap: Position[] = [{ x, y }];
      seen[y][x] = true;
      for (let i = 0; i < scrap.length; i++) {
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const next = { x: scrap[i].x + dx, y: scrap[i].y + dy };
          if (seen[next.y]?.[next.x] !== false) continue;
          seen[next.y][next.x] = true;
          scrap.push(next);
        }
      }
      if (scrap.length < SMALLEST_THICKET) for (const at of scrap) open[at.y][at.x] = true;
    }
  }
}
