import type { Position } from '../types';

/** Node in the A* open/closed sets */
interface PathNode {
  x: number;
  y: number;
  g: number; // Cost from start
  h: number; // Heuristic to goal
  f: number; // g + h
  parent: PathNode | null;
}

/**
 * Manhattan distance heuristic (optimal for 4-direction movement)
 */
function heuristic(a: Position, b: Position): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/**
 * Create a unique key for a tile position (for Set/Map operations)
 */
function tileKey(x: number, y: number): string {
  return `${x},${y}`;
}

/** A* over cardinal neighbours. Inputs are tile indices, steps are tile centres.
 * An optional distance limit rules out long detours before checking collisions. */
export function findGridPath(
  startTile: Position,
  targetTile: Position,
  walkable: (x: number, y: number) => boolean,
  maxSteps = Infinity
): Position[] | null {
  // Already at destination?
  if (startTile.x === targetTile.x && startTile.y === targetTile.y) {
    return [];
  }

  // A* algorithm
  const openSet: PathNode[] = [];
  const closedSet = new Set<string>();

  const startNode: PathNode = {
    x: startTile.x,
    y: startTile.y,
    g: 0,
    h: heuristic(startTile, targetTile),
    f: 0,
    parent: null,
  };
  startNode.f = startNode.g + startNode.h;
  openSet.push(startNode);

  // 4-directional movement (no diagonals - feels more natural in tile games)
  const directions = [
    { x: 0, y: -1 }, // up
    { x: 0, y: 1 }, // down
    { x: -1, y: 0 }, // left
    { x: 1, y: 0 }, // right
  ];

  // Limit iterations to prevent infinite loops on large/broken maps
  const maxIterations = 2000;
  let iterations = 0;

  while (openSet.length > 0 && iterations < maxIterations) {
    iterations++;

    // Find node with lowest f score
    let lowestIdx = 0;
    for (let i = 1; i < openSet.length; i++) {
      if (openSet[i].f < openSet[lowestIdx].f) {
        lowestIdx = i;
      }
    }
    const current = openSet[lowestIdx];

    // Reached goal?
    if (current.x === targetTile.x && current.y === targetTile.y) {
      return reconstructPath(current);
    }

    // Move from open to closed
    openSet.splice(lowestIdx, 1);
    closedSet.add(tileKey(current.x, current.y));

    // Check neighbours
    for (const dir of directions) {
      const nx = current.x + dir.x;
      const ny = current.y + dir.y;
      const key = tileKey(nx, ny);

      // Skip if already evaluated
      if (closedSet.has(key)) continue;

      const tentativeG = current.g + 1;
      const h = heuristic({ x: nx, y: ny }, targetTile);
      if (tentativeG + h > maxSteps || !walkable(nx, ny)) continue;

      // Check if this neighbour is already in open set
      let neighbour = openSet.find((n) => n.x === nx && n.y === ny);

      if (!neighbour) {
        // New node
        neighbour = {
          x: nx,
          y: ny,
          g: tentativeG,
          h,
          f: 0,
          parent: current,
        };
        neighbour.f = neighbour.g + neighbour.h;
        openSet.push(neighbour);
      } else if (tentativeG < neighbour.g) {
        // Found a better path to this node
        neighbour.g = tentativeG;
        neighbour.f = neighbour.g + neighbour.h;
        neighbour.parent = current;
      }
    }
  }

  // No path found
  return null;
}

/**
 * Reconstruct path from goal node back to start
 */
function reconstructPath(goalNode: PathNode): Position[] {
  const path: Position[] = [];
  let current: PathNode | null = goalNode;

  while (current) {
    // Convert tile coords to tile center for smooth movement
    path.unshift({ x: current.x + 0.5, y: current.y + 0.5 });
    current = current.parent;
  }

  // Remove starting position (player is already there)
  if (path.length > 0) {
    path.shift();
  }

  return path;
}
