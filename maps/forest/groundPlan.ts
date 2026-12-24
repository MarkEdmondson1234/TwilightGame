/**
 * Where you can walk in a stretch of forest: trails and clearings, with thicket
 * between them.
 *
 * The mines' maze decides what joins to what. Here each of its cells is a widening in
 * the trail, a little out of line with its neighbours, and each join is a bent
 * path, so that none of it looks like a grid.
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
const WIDENING = 1.6;
const TRAIL = 1.25;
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
  /** The open tiles across the one trail that leads there. */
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
  const trail = (a: Position, b: Position, bend: number) => {
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const side = { x: -(b.y - a.y) / length, y: (b.x - a.x) / length };
    const at = (t: number): Position => ({
      x: a.x + (b.x - a.x) * t + side.x * bend * Math.sin(Math.PI * t),
      y: a.y + (b.y - a.y) * t + side.y * bend * Math.sin(Math.PI * t),
    });
    const steps = Math.ceil(length * 2);
    for (let i = 0; i <= steps; i++) carve(at(i / steps), TRAIL);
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

  // --- Widenings, clearings and the trails between them ---------------------------
  for (const node of nodes) carve(node, WIDENING);
  const middles = maze.cavernCells.map(({ col, row }) => ({
    x: FIRST.x + (col + 0.5) * PITCH.x,
    y: FIRST.y + (row + 0.5) * PITCH.y,
  }));
  middles.forEach((middle, i) => carve(middle, i === 0 ? ENTRY_CLEARING : CLEARING));

  const ways = new Map<number, Position[]>();
  const neighbours = new Map<number, number[]>();
  for (const { from, to } of maze.links) {
    const [a, b] = [keyOf(from), keyOf(to)];
    neighbours.set(a, [...(neighbours.get(a) ?? []), b]);
    neighbours.set(b, [...(neighbours.get(b) ?? []), a]);
    const halfway = trail(nodes[a], nodes[b], (rng() * 2 - 1) * BEND);
    for (const cell of [a, b]) ways.set(cell, [...(ways.get(cell) ?? []), halfway]);
  }

  // --- Ways out -------------------------------------------------------------------
  // From the village: level with the first widening, right to the edge.
  trail({ x: 1.5, y: 15.5 }, nodes[keyOf({ col: 0, row: 2 })], 0);
  const taken = new Set<number>();
  for (const gate of gates) {
    const row = gate.y < height / 2 ? 0 : rows - 1;
    const col = Math.round((gate.x + 0.5 - FIRST.x) / PITCH.x);
    taken.add(keyOf({ col, row }));
    trail({ x: gate.x + 0.5, y: gate.y + 0.5 }, nodes[keyOf({ col, row })], 0);
  }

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
    if (taken.has(cell)) continue;
    if (col === cols - 1) far.push({ cell, at: { x: width - 2, y: Math.floor(y) } });
    else if (col < cols / 2 || gates.length > 0) continue;
    else if (row === 0) far.push({ cell, at: { x: Math.floor(x), y: 1 } });
    else if (row === rows - 1) far.push({ cell, at: { x: Math.floor(x), y: height - 2 } });
  }
  const onwards = far.reduce((best, way) =>
    steps.get(way.cell)! > steps.get(best.cell)! ? way : best
  );
  taken.add(onwards.cell);
  trail(nodes[onwards.cell], { x: onwards.at.x + 0.5, y: onwards.at.y + 0.5 }, 0);

  // --- Dead ends --------------------------------------------------------------------
  const deadEnds: DeadEnd[] = [];
  nodes.forEach((node, cell) => {
    if (taken.has(cell) || inClearing.has(cell) || ways.get(cell)?.length !== 1) return;
    const [halfway] = ways.get(cell)!;
    const length = Math.hypot(halfway.x - node.x, halfway.y - node.y);
    const along = { x: (halfway.x - node.x) / length, y: (halfway.y - node.y) / length };
    const pass: Position[] = [];
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const dx = x + 0.5 - halfway.x;
        const dy = y + 0.5 - halfway.y;
        const forward = Math.abs(dx * along.x + dy * along.y);
        const sideways = Math.abs(dx * along.y - dy * along.x);
        if (open[y][x] && forward <= 0.72 && sideways <= TRAIL + 1) pass.push({ x, y });
      }
    }
    deadEnds.push({ middle: { x: Math.floor(node.x), y: Math.floor(node.y) }, pass });
  });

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
