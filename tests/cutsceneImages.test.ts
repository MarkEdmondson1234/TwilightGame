/**
 * Every cutscene background resolves to a real file.
 *
 * Cutscene layers are CSS background images named by bare file name, so a typo
 * or a changed extension draws nothing and reports nothing. Fix a failure by
 * correcting the name in data/cutscenes/, or by running
 * `npm run optimize-assets` if the art is new (PNG sources ship as .webp).
 */
/** @vitest-environment node */
import { describe, it, expect } from 'vitest';
import { readdirSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_CUTSCENES } from '../data/cutscenes';

const PUBLIC_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public');

/** Never drawn, and never seen: nothing triggers this cutscene. Remove it when the art lands. */
const AWAITING_ART = new Set(['game_intro']);

/** Case-sensitive, unlike existsSync on macOS and Windows. */
function existsExactly(file: string): boolean {
  try {
    return readdirSync(dirname(file)).includes(file.split('/').pop()!);
  } catch {
    return false;
  }
}

describe('cutscene images', () => {
  it('every background layer exists', () => {
    const missing: string[] = [];
    let checked = 0;
    for (const cutscene of ALL_CUTSCENES) {
      if (AWAITING_ART.has(cutscene.id)) continue;
      for (const scene of cutscene.scenes) {
        for (const { image } of scene.backgroundLayers) {
          const url = image.startsWith('/')
            ? image
            : `/TwilightGame/assets-optimized/cutscenes/${image}`;
          checked++;
          if (!existsExactly(join(PUBLIC_DIR, url.replace('/TwilightGame/', '')))) {
            missing.push(`${cutscene.id}/${scene.id}: ${url}`);
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(20);
    expect([...new Set(missing)]).toEqual([]);
  });
});
