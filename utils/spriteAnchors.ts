import type { MapDefinition, SpriteMetadata } from '../types';
import { metadataCache } from './MetadataCache';
import { visualTileType } from './visualTileType';
import { calculateScanBounds, calculateSpriteMargin, type VisibleRange } from './viewportUtils';

interface Anchor {
  x: number;
  y: number;
  metadata: SpriteMetadata;
}

const indices = new WeakMap<MapDefinition, { rows: Anchor[][] }>();

export function invalidateSpriteAnchors(map: MapDefinition): void {
  indices.delete(map);
}

/** Built once on first use and shared by the sprite and shadow passes. */
export function spriteAnchors(map: MapDefinition) {
  const cached = indices.get(map);
  if (cached) return cached;

  const rows = map.grid.map((row, y) => {
    const anchors: Anchor[] = [];
    row.forEach((type, x) => {
      const metadata = metadataCache.getMetadata(visualTileType(type, x, y));
      if (metadata) anchors.push({ x, y, metadata });
    });
    return anchors;
  });
  const index = { rows };
  indices.set(map, index);
  return index;
}

/** Preserve the old overscan for offset artwork and long shadows, skipping empty ground. */
export function* visibleSpriteAnchors(map: MapDefinition, range: VisibleRange) {
  const { rows } = spriteAnchors(map);
  const margin = calculateSpriteMargin(metadataCache.maxSpriteSize);
  const bounds = calculateScanBounds(range, map.width, map.height, margin);
  for (let y = bounds.startY; y <= bounds.endY; y++) {
    for (const anchor of rows[y]) {
      if (anchor.x > bounds.endX) break;
      if (anchor.x >= bounds.startX) yield anchor;
    }
  }
}
