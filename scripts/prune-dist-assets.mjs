#!/usr/bin/env node
/**
 * Leave the original artwork out of the published site.
 *
 * Vite copies the whole of public/ to dist/, including public/assets/ — the
 * full-resolution originals the optimiser reads. The game loads its optimised
 * copies from /assets-optimized/, so ~550 MB of the site was art nobody could
 * see, and GitHub Pages refuses sites over 1 GB. This runs after `vite build`
 * and deletes from dist/assets/ whatever the built game does not mention. The
 * originals in public/assets/ are never touched.
 *
 * What to keep is read from the build output itself, not a hand-kept list:
 *   - a whole path ("/TwilightGame/assets/particles/rain.png") keeps that file;
 *   - a template (`/TwilightGame/assets/${id}/base/down_0.png`) keeps every file
 *     that matches it.
 * A path ending in a directory (string concatenation) keeps the directory.
 *
 * The build fails if a whole path names a file that does not exist, or if a
 * template matches nothing: either is a picture or sound that would be missing
 * in the game. It also fails if the finished site is over SITE_LIMIT_MB.
 * Guarded by tests/pruneDistAssets.test.ts.
 */
import { existsSync, readdirSync, readFileSync, rmdirSync, statSync, unlinkSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ASSET_BASE = '/TwilightGame/assets/';
/**
 * Pictures the code already asks for that have not been drawn yet. Until they
 * are, the festival places a decoration nobody can see. Delete the entry when
 * the file lands; an entry whose file exists fails the test.
 */
export const ART_NOT_DRAWN_YET = ['seasonal/maypole.png', 'seasonal/bonfire.png'];

/** GitHub Pages' limit is 1 GB; stop well before a deploy is refused. */
const SITE_LIMIT_MB = 800;
/** Characters that end a path in JS, CSS or HTML source. */
const PATH_END = new Set(['"', "'", '`', ')', '(', '<', '>', '\\', '\n', ' ', '?', '#', ',', ';']);

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Every asset path mentioned in some built source.
 * @returns {{ text: string, dynamic: boolean, regex: RegExp }[]}
 */
export function findAssetReferences(source) {
  const found = new Map();
  let from = source.indexOf(ASSET_BASE);
  while (from !== -1) {
    let i = from + ASSET_BASE.length;
    let text = '';
    let pattern = '';
    while (i < source.length && !PATH_END.has(source[i])) {
      if (source[i] === '$' && source[i + 1] === '{') {
        // Skip the whole expression, however deeply its braces nest.
        let depth = 1;
        i += 2;
        while (i < source.length && depth > 0) {
          if (source[i] === '{') depth++;
          else if (source[i] === '}') depth--;
          i++;
        }
        text += '${}';
        pattern += '.+';
      } else {
        text += source[i];
        pattern += escapeRegex(source[i]);
        i++;
      }
    }
    if (text) {
      const isDirectory = text.endsWith('/');
      found.set(text, {
        text,
        dynamic: isDirectory || text.includes('${}'),
        regex: new RegExp(`^${pattern}${isDirectory ? '.+' : ''}$`),
      });
    }
    from = source.indexOf(ASSET_BASE, i);
  }
  return [...found.values()];
}

/** Split asset files into those the references need and those they do not. */
export function planPrune(files, references) {
  const keep = files.filter((file) => references.some((ref) => ref.regex.test(file)));
  const kept = new Set(keep);
  return {
    keep,
    drop: files.filter((file) => !kept.has(file)),
    missing: references
      .filter((ref) => !files.some((file) => ref.regex.test(file)))
      .map((ref) => ref.text),
  };
}

export function listFiles(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
}

const megabytes = (files) => files.reduce((sum, file) => sum + statSync(file).size, 0) / 1e6;

function removeEmptyDirs(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) removeEmptyDirs(join(dir, entry.name));
  }
  if (readdirSync(dir).length === 0) rmdirSync(dir);
}

function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const dist = resolve(root, process.argv[2] ?? 'dist');
  const originals = join(root, 'public', 'assets');
  if (!existsSync(join(dist, 'index.html'))) {
    console.error(`[prune-assets] ${dist} is not a build — run after \`vite build\``);
    process.exit(1);
  }

  // Vite writes its bundles into dist/assets/ too. Only files that came from
  // public/assets/ are candidates, so a bundle can never be deleted.
  const assetsDir = join(dist, 'assets');
  const candidates = listFiles(originals)
    .map((file) => relative(originals, file).split(sep).join('/'))
    .filter((file) => existsSync(join(assetsDir, file)));

  const source = listFiles(dist)
    .filter((file) => /\.(js|css|html|json|md)$/.test(file))
    .map((file) => readFileSync(file, 'utf8'))
    .join('\n');
  const bundles = listFiles(assetsDir).map((file) => relative(assetsDir, file).split(sep).join('/'));
  const references = findAssetReferences(source).filter(
    (ref) => candidates.some((file) => ref.regex.test(file)) || !bundles.some((f) => ref.regex.test(f))
  );

  const plan = planPrune(candidates, references);
  const { keep, drop } = plan;
  const missing = plan.missing.filter((file) => !ART_NOT_DRAWN_YET.includes(file));
  if (plan.missing.length > missing.length) {
    console.warn(`[prune-assets] art still to be drawn: ${ART_NOT_DRAWN_YET.join(', ')}`);
  }
  if (missing.length > 0) {
    console.error(
      '[prune-assets] the game asks for these, but public/assets/ has no such file:\n  ' +
        missing.join('\n  ')
    );
    process.exit(1);
  }

  const dropped = drop.map((file) => join(assetsDir, file));
  const droppedMb = megabytes(dropped);
  dropped.forEach((file) => unlinkSync(file));
  removeEmptyDirs(assetsDir);

  const siteMb = megabytes(listFiles(dist));
  console.log(
    `[prune-assets] left out ${drop.length} originals (${droppedMb.toFixed(0)} MB), ` +
      `kept ${keep.length}; site is ${siteMb.toFixed(0)} MB`
  );
  if (siteMb > SITE_LIMIT_MB) {
    console.error(
      `[prune-assets] over the ${SITE_LIMIT_MB} MB ceiling (GitHub Pages refuses 1 GB). ` +
        'Move audio or room art to a storage bucket, or optimise what was added.'
    );
    process.exit(1);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
