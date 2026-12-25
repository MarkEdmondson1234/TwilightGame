/**
 * The published site leaves out original artwork — but never a file the game uses.
 *
 * public/assets/ holds ~590 MB of full-resolution originals, and GitHub Pages
 * refuses sites over 1 GB. scripts/prune-dist-assets.mjs deletes the ones the
 * built game does not mention. If it misreads a reference, a picture or sound
 * vanishes from the live site only: `make dev` still serves the original, so
 * nobody notices until a player does. These tests pin how references are read.
 *
 * If "art not drawn yet" fails, the art has landed: delete its entry.
 */
/** @vitest-environment node */
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as prune from '../scripts/prune-dist-assets.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { findAssetReferences, planPrune, ART_NOT_DRAWN_YET } = prune as {
  findAssetReferences: (source: string) => { text: string; dynamic: boolean; regex: RegExp }[];
  planPrune: (
    files: string[],
    refs: { regex: RegExp; text: string }[]
  ) => { keep: string[]; drop: string[]; missing: string[] };
  ART_NOT_DRAWN_YET: string[];
};

const plan = (files: string[], source: string) => planPrune(files, findAssetReferences(source));

describe('pruning original artwork from the build', () => {
  it('keeps files named in full, in any kind of quoting', () => {
    const files = ['a/1.png', 'a/2.mp3', 'a/3.png', 'a/4.png'];
    const source = `x="/TwilightGame/assets/a/1.png";y='/TwilightGame/assets/a/2.mp3';*{cursor:url(/TwilightGame/assets/a/3.png)}`;
    expect(plan(files, source)).toEqual({
      keep: ['a/1.png', 'a/2.mp3', 'a/3.png'],
      drop: ['a/4.png'],
      missing: [],
    });
  });

  it('keeps everything a template could name, even with nested braces', () => {
    const files = ['character1/base/down_0.png', 'character1/base/down_1.png', 'ui/dpad_up.png'];
    const source =
      '`/TwilightGame/assets/${f({a:{b:1}})}/down_0.png`;`/TwilightGame/assets/ui/dpad_${s}.png`';
    expect(plan(files, source).drop).toEqual(['character1/base/down_1.png']);
  });

  it('keeps a whole directory when code joins a name on to it', () => {
    const files = ['audio/a.mp3', 'audio/b.mp3', 'tiles/a.png'];
    expect(plan(files, '"/TwilightGame/assets/audio/"+name').drop).toEqual(['tiles/a.png']);
  });

  it('reports files and templates that match nothing', () => {
    const source = '"/TwilightGame/assets/gone.png";`/TwilightGame/assets/none/${x}.png`';
    expect(plan(['a.png'], source).missing).toEqual(['gone.png', 'none/${}.png']);
  });

  it('is not fooled by the optimised copies', () => {
    const source = '"/TwilightGame/assets-optimized/tiles/grass.png"';
    expect(plan(['tiles/grass.png'], source).drop).toEqual(['tiles/grass.png']);
  });

  it('is never asked to follow a path joined from two halves', () => {
    // `${BASE_URL}${path}` hides the folder from the build, which then deletes
    // the pictures. That emptied the "More icons" emotes on the live site.
    const sources = import.meta.glob<string>(
      ['../{multiplayer,components,data,utils,hooks,minigames,maps}/**/*.{ts,tsx}', '../*.{ts,tsx}'],
      { query: '?raw', import: 'default', eager: true }
    );
    expect(Object.keys(sources).length).toBeGreaterThan(100);
    const hidden = Object.keys(sources).filter((f) => /BASE_URL\}\$\{/.test(sources[f]));
    expect(hidden, 'Write the assets/… folder out after BASE_URL').toEqual([]);
  });

  it('runs as part of the build', () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>;
    };
    expect(pkg.scripts.build).toMatch(/vite build && .*prune-dist-assets\.mjs/);
  });

  it('lists only art that really is still missing', () => {
    const landed = ART_NOT_DRAWN_YET.filter((f) => existsSync(join(ROOT, 'public/assets', f)));
    expect(landed, 'Delete these from ART_NOT_DRAWN_YET in prune-dist-assets.mjs').toEqual([]);
  });
});
