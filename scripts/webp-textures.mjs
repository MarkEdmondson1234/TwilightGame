/**
 * Vite plugin: a lossless WebP copy of every optimised PNG, for the renderer.
 *
 * `vite build` writes `tree.png.webp` next to `tree.png` in the output, and the
 * built game's TextureManager downloads that one (textureFileUrl in
 * utils/textureVariants.ts). Every visible pixel is identical and the file is
 * roughly 40% smaller, which is time a phone spends waiting for the village.
 *
 * Build output only: nothing is committed, the PNGs stay the source of truth,
 * React <img>s still use them, and the dev server never asks for a copy.
 * Guarded by tests/webpTextures.test.ts.
 */
import { readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

/** Must match WEBP_SUFFIX in utils/textureVariants.ts. */
export const WEBP_SUFFIX = '.webp';

/** Lossless: this is hand-drawn art. Effort 2 builds sooner than the default 4 for 1% more size. */
export const encode = (png) => sharp(png).webp({ lossless: true, effort: 2 });

export async function writeWebpCopies(dir) {
  const files = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.png'))
    .map((entry) => join(entry.parentPath, entry.name));
  const queue = [...files];
  let bytes = 0;
  await Promise.all(
    Array.from({ length: availableParallelism() }, async () => {
      for (let file = queue.pop(); file; file = queue.pop()) {
        const { size } = await encode(file).toFile(file + WEBP_SUFFIX);
        bytes += size;
      }
    })
  );
  return { count: files.length, mb: bytes / 1e6 };
}

/** @returns {import('vite').Plugin} */
export function webpTextures() {
  let outDir = 'dist';
  return {
    name: 'webp-textures',
    apply: 'build',
    config: () => ({ define: { __WEBP_TEXTURES__: 'true' } }),
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    async closeBundle() {
      const { count, mb } = await writeWebpCopies(join(outDir, 'assets-optimized'));
      console.log(`[webp-textures] ${count} lossless copies, ${mb.toFixed(0)} MB`);
    },
  };
}
