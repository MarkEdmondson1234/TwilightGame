/**
 * How much room a plant's picture takes up, which is often far more than the tile
 * it stands on: a hazel bush is four tiles across. Used to keep pictures from
 * lying over each other, and trees from standing in front of doors.
 */
import { metadataCache } from '../../utils/MetadataCache';
import type { Position, TileType } from '../../types';

/** The outer edges of the pictures are empty. */
const EMPTY_EDGE = 0.18;
/** How far the thicket's own bushes stick out past it, in tiles (BUSHES in utils/pixi/Thicket.ts). */
const THICKET_REACH = 0.45;

/** The tiles a plant's picture touches, or comes within `reach` of. */
export function tilesUnder(tile: TileType, x: number, y: number, reach = 0): Position[] {
  const sprite = metadataCache.getMetadata(tile);
  const width = sprite?.spriteWidth ?? 1;
  const height = sprite?.spriteHeight ?? 1;
  const left = x + (sprite?.offsetX ?? 0) + width * EMPTY_EDGE - reach;
  const right = x + (sprite?.offsetX ?? 0) + width * (1 - EMPTY_EDGE) + reach;
  const top = y + (sprite?.offsetY ?? 0) + height * EMPTY_EDGE - reach;
  // The foot of a plant is at the very bottom of its picture.
  const bottom = y + (sprite?.offsetY ?? 0) + height + reach;
  const under: Position[] = [];
  for (let ty = Math.floor(top); ty < bottom; ty++) {
    for (let tx = Math.floor(left); tx < right; tx++) under.push({ x: tx, y: ty });
  }
  return under;
}

/** Whether a plant here would be half buried in the thicket, or lie across it. */
export const touchesThicket = (
  isThicket: (x: number, y: number) => boolean,
  tile: TileType,
  x: number,
  y: number
): boolean => tilesUnder(tile, x, y, THICKET_REACH).some((at) => isThicket(at.x, at.y));
