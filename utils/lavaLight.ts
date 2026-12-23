/**
 * How dark each spot of a lava level is. There are no lanterns down there: the
 * rivers light their own banks, and the light fades with distance from them.
 * The crystal cave has a glow of its own, so that it can be found.
 *
 * Worked out once for a level, a few samples to a tile, and stretched over it
 * smoothly by utils/pixi/LavaLight.ts.
 */
import { TileType, type MapDefinition, type Position } from '../types';

export const LIGHT = {
  samplesPerTile: 6,
  /** Tiles of lava outside the map that are lit too, as phones can scroll out there. */
  margin: 12,
  /** Tiles of rock the lava's light crosses before it is spent. */
  reach: 3.6,
  /** The warm colour it throws does not carry as far. */
  warmReach: 2.2,
  crystalReach: 4,
};

/** Samples across the level and its margin, row by row. */
export interface LightMap {
  width: number;
  height: number;
  /** 0 fully lit, 1 as dark as the level gets. */
  dark: Float32Array;
  /** 0 none, 1 beside the lava. */
  warm: Float32Array;
  /** 0 none, 1 in the mouth of the crystal cave. */
  crystal: Float32Array;
}

/** The painted lava in each pool: across and down, from the middle of its square of tiles. */
const LAKES: Partial<Record<TileType, { size: number; across: number; down: number }>> = {
  [TileType.LAVA_LAKE_SM]: { size: 2, across: 0.8, down: 0.5 },
  [TileType.LAVA_LAKE_MD]: { size: 5, across: 2.1, down: 1.4 },
};
const LIT = new Set([TileType.LAVA_SEA, TileType.LAVA_BRIDGE, TileType.LAVA_BRIDGE_SUNK]);

const smooth = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** Distance of every sample from the nearest lit one, in tiles: two passes, each way. */
function distances(lit: Uint8Array, width: number, height: number): Float32Array {
  const out = new Float32Array(lit.length);
  for (let i = 0; i < out.length; i++) out[i] = lit[i] ? 0 : Infinity;
  const step = 1 / LIGHT.samplesPerTile;
  const near = [
    [-1, 0, step],
    [0, -1, step],
    [-1, -1, step * Math.SQRT2],
    [1, -1, step * Math.SQRT2],
  ];
  const pass = (from: number, direction: 1 | -1) => {
    for (let n = 0, i = from; n < out.length; n++, i += direction) {
      const x = i % width;
      const y = (i - x) / width;
      for (const [dx, dy, cost] of near) {
        const nx = x + dx * direction;
        const ny = y + dy * direction;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        out[i] = Math.min(out[i], out[ny * width + nx] + cost);
      }
    }
  };
  pass(0, 1);
  pass(out.length - 1, -1);
  return out;
}

export function lavaLightMap(map: MapDefinition): LightMap {
  const k = LIGHT.samplesPerTile;
  const m = LIGHT.margin;
  const width = (map.width + m * 2) * k;
  const height = (map.height + m * 2) * k;
  // All lava outside the map; inside it, only where the level says.
  const lit = new Uint8Array(width * height).fill(1);
  for (let y = m * k; y < height - m * k; y++) {
    lit.fill(0, y * width + m * k, (y + 1) * width - m * k);
  }
  let cave: Position | null = null;
  const light = (
    left: number,
    top: number,
    size: number,
    inside: (dx: number, dy: number) => boolean
  ) => {
    for (let y = top * k; y < Math.min(height, (top + size) * k); y++) {
      for (let x = left * k; x < Math.min(width, (left + size) * k); x++) {
        const dx = (x + 0.5) / k - left - size / 2;
        const dy = (y + 0.5) / k - top - size / 2;
        if (inside(dx, dy)) lit[y * width + x] = 1;
      }
    }
  };
  map.grid.forEach((row, mapY) =>
    row.forEach((tile, mapX) => {
      const x = mapX + m;
      const y = mapY + m;
      if (LIT.has(tile)) light(x, y, 1, () => true);
      const lake = LAKES[tile];
      if (lake) {
        light(x, y, lake.size, (dx, dy) => Math.hypot(dx / lake.across, dy / lake.down) < 1);
      }
      if (tile === TileType.LAVA_LEAP_CAVE) cave = { x: x + 0.5, y: y + 0.5 };
    })
  );

  const away = distances(lit, width, height);
  const dark = new Float32Array(away.length);
  const warm = new Float32Array(away.length);
  const crystal = new Float32Array(away.length);
  const glow = cave as Position | null;
  for (let i = 0; i < away.length; i++) {
    if (glow) {
      const x = ((i % width) + 0.5) / k - glow.x;
      const y = (Math.floor(i / width) + 0.5) / k - glow.y;
      crystal[i] = 1 - smooth(Math.hypot(x, y) / LIGHT.crystalReach);
    }
    dark[i] = smooth(away[i] / LIGHT.reach) * (1 - crystal[i]);
    warm[i] = 1 - smooth(away[i] / LIGHT.warmReach);
  }
  return { width, height, dark, warm, crystal };
}
