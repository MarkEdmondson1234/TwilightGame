/** @vitest-environment node */
/**
 * What stops you at a tree or a bush has to be at its foot. Pictures get
 * redrawn and resized while the box stays put, which nothing notices: the tall
 * spruce once blocked empty grass nearly three tiles from its trunk.
 */
import { join } from 'path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { SPRITE_METADATA, TILE_LEGEND } from '../constants';
import { TileType } from '../types';

const PLANTS = [
  TileType.TREE,
  TileType.TREE_BIG,
  TileType.OAK_TREE,
  TileType.SPRUCE_TREE,
  TileType.SPRUCE_TREE_SMALL,
  TileType.SAKURA_TREE,
  TileType.DEAD_SPRUCE,
  TileType.WILLOW_TREE,
  TileType.BUSH,
  TileType.BRAMBLES,
  TileType.HAZEL_BUSH,
  TileType.BLUEBERRY_BUSH,
  TileType.TREE_STUMP,
  TileType.FAIRY_OAK,
  TileType.GIANT_MUSHROOM,
];
const SIZE = 200;
const SOLID_ALPHA = 110;
const BAND = 8;
/** In tiles. Roots and grass may trail a little below the box. */
const BELOW_FOOT = 0.15;
const ABOVE_FOOT = 0.65;

/** Rows and columns of the picture that have something drawn in them near its foot. */
async function footOf(url: string) {
  const file = join(__dirname, '../public', url.replace('/TwilightGame/', ''));
  const pixels = await sharp(file)
    .resize(SIZE, SIZE, { fit: 'fill' })
    .ensureAlpha()
    .raw()
    .toBuffer();
  const drawn = (y: number) =>
    Array.from({ length: SIZE }, (_, x) => x).filter(
      (x) => pixels[(y * SIZE + x) * 4 + 3] > SOLID_ALPHA
    );
  let bottom = SIZE - 1;
  while (bottom > 0 && drawn(bottom).length < 3) bottom--;
  return {
    bottom: (bottom + 1) / SIZE, // A few rows together, as a bush is mostly gaps.
    drawn: (row: number) =>
      Array.from({ length: BAND }, (_, i) => drawn(Math.max(0, row - i)))
        .flat()
        .map((x) => x / SIZE),
  };
}

describe('the solid part of a plant', () => {
  it.each(PLANTS.map((tile) => [TileType[tile], tile] as const))(
    'is at the foot of the picture: %s',
    async (_, tile) => {
      const sprite = SPRITE_METADATA.find(({ tileType }) => tileType === tile)!;
      const { seasonalImages } = TILE_LEGEND[tile];
      const urls = new Set(
        seasonalImages
          ? Object.values(seasonalImages).flat()
          : [sprite.image].flat().filter((url): url is string => !!url)
      );
      expect(urls.size).toBeGreaterThan(0);
      for (const url of urls) {
        const foot = await footOf(url);
        const footY = sprite.offsetY + foot.bottom * sprite.spriteHeight;
        const boxBottom = sprite.collisionOffsetY! + sprite.collisionHeight!;
        expect(boxBottom, `${url}: box ends below its foot`).toBeLessThan(footY + BELOW_FOOT);
        expect(boxBottom, `${url}: box ends above its foot`).toBeGreaterThan(footY - ABOVE_FOOT);

        const middle = sprite.collisionOffsetX! + sprite.collisionWidth! / 2;
        const row = Math.round(((boxBottom - sprite.offsetY) / sprite.spriteHeight) * SIZE) - 2;
        const across = foot
          .drawn(Math.min(row, Math.round(foot.bottom * SIZE) - 1))
          .map((x) => sprite.offsetX + x * sprite.spriteWidth);
        expect(middle, `${url}: box is left of it`).toBeGreaterThan(Math.min(...across) - 0.25);
        expect(middle, `${url}: box is right of it`).toBeLessThan(Math.max(...across) + 0.25);
      }
    }
  );
});
