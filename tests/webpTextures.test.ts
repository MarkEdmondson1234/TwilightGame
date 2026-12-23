/**
 * @vitest-environment node
 *
 * Built games download a WebP copy of each texture (scripts/webp-textures.mjs).
 * Two ways this goes wrong in silence: the copy is not quite the artist's
 * picture, or the build and the game disagree on its name and every texture is
 * asked for twice.
 */
import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { resolve } from 'node:path';
import { encode, WEBP_SUFFIX as BUILD_SUFFIX } from '../scripts/webp-textures.mjs';
import { textureFileUrl, WEBP_SUFFIX } from '../utils/textureVariants';

const BASE = '/TwilightGame/assets-optimized';

describe('WebP texture copies', () => {
  it('keep every visible pixel exactly', async () => {
    const png = resolve(__dirname, '../public/assets-optimized/tiles/birch_winter.png');
    const raw = (image: sharp.Sharp) => image.ensureAlpha().raw().toBuffer();
    const before = await raw(sharp(png));
    const after = await raw(sharp(await encode(png).toBuffer()));
    expect(after.length).toBe(before.length);
    let different = 0;
    for (let i = 0; i < before.length; i += 4) {
      const alpha = before[i + 3];
      // The colour under a fully transparent pixel is never drawn.
      const same = after[i + 3] === alpha && (alpha === 0 || before.readUIntBE(i, 3) === after.readUIntBE(i, 3));
      if (!same) different++;
    }
    expect(different).toBe(0);
  });

  it('are asked for by the name the build gives them, after picking the phone size', () => {
    expect(WEBP_SUFFIX).toBe(BUILD_SUFFIX);
    expect(textureFileUrl(`${BASE}/tiles/oak.png`, true, true)).toBe(`${BASE}/tiles/oak.png.webp`);
    expect(textureFileUrl(`${BASE}/npcs/mum.png`, true, true)).toBe(`${BASE}/npcs/mum@half.png.webp`);
  });

  it('are not asked for where none exist', () => {
    for (const url of [`${BASE}/rooms/home.jpg`, '/TwilightGame/assets/particles/rain.png', 'data:image/png;base64,AA']) {
      expect(textureFileUrl(url, false, true)).toBe(url);
    }
    expect(textureFileUrl(`${BASE}/tiles/oak.png`, false)).toBe(`${BASE}/tiles/oak.png`);
  });
});
