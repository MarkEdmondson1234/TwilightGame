/**
 * The art inbox: pictures waiting in incoming-art/, with a note for each in
 * incoming-art/notes.json. Shared by the "Add art" page (server.mjs) and the
 * command line (cli.mjs). Originals are never changed or deleted here.
 */
import { execFile } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, parse, sep } from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';

/** Characters and scenery are drawn into frames of 512 px and up. */
const SMALL_PX = 512;
const PICTURE = /\.(png|jpe?g|webp|gif)$/i;
const FORMAT_EXTENSIONS = {
  png: ['.png'],
  jpeg: ['.jpg', '.jpeg'],
  webp: ['.webp'],
  gif: ['.gif'],
};

/** A plain file name: no folders, hidden files or control characters. */
export function safeName(name) {
  const base = String(name).normalize('NFC').split(/[/\\]/).pop();
  // eslint-disable-next-line no-control-regex
  const clean = base
    .replace(/[\u0000-\u001f\u007f:*?"<>|]/g, '')
    .replace(/^[.\s]+/, '')
    .trim();
  const { name: stem, ext } = parse(clean);
  return `${stem.slice(0, 100) || 'picture'}${ext.slice(0, 6)}`;
}

/** Problems worth telling the person about while they can still ask for a better file. */
export async function inspect(bytes) {
  const image = sharp(bytes);
  const { width, height, format } = await image.metadata();
  const { isOpaque } = await image.stats();
  const warnings = [];
  if (isOpaque) {
    warnings.push(
      'No see-through background, so it may show as a box. Fine for a whole room or scene.'
    );
  }
  if (Math.max(width, height) < SMALL_PX) {
    warnings.push(`Small (${width}×${height}). It may look blurry unless it is an icon.`);
  }
  return { width, height, format, warnings };
}

/** iPhone photos arrive as HEIC, which sharp cannot read; macOS can. */
async function heicToPng(bytes) {
  const dir = await mkdtemp(join(tmpdir(), 'art-inbox-'));
  try {
    await writeFile(join(dir, 'in.heic'), bytes);
    await promisify(execFile)('/usr/bin/sips', [
      '-s',
      'format',
      'png',
      join(dir, 'in.heic'),
      '--out',
      join(dir, 'out.png'),
    ]);
    return await readFile(join(dir, 'out.png'));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Every picture the game is built from, by top-level folder of public/assets/. */
export function listGameArt(dir) {
  const folders = new Map();
  for (const entry of readdirSync(dir, { recursive: true })) {
    const file = entry.split(sep).join('/');
    if (!PICTURE.test(file) || !file.includes('/')) continue;
    const name = file.split('/')[0];
    folders.set(name, [...(folders.get(name) ?? []), file]);
  }
  return [...folders]
    .map(([name, files]) => ({ name, files: files.sort() }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function createStore(dir) {
  mkdirSync(dir, { recursive: true });
  const notesFile = join(dir, 'notes.json');
  const readNotes = () =>
    existsSync(notesFile) ? JSON.parse(readFileSync(notesFile, 'utf8')) : {};
  const files = () =>
    readdirSync(dir).filter((file) => PICTURE.test(file) && !file.startsWith('.'));

  /** Change one picture's entry. Throws for a picture that is not in the inbox. */
  function update(file, changes) {
    if (!files().includes(file)) throw new Error(`Not in the art inbox: ${file}`);
    const notes = readNotes();
    notes[file] = { note: '', status: 'waiting', ...notes[file], ...changes };
    writeFileSync(`${notesFile}.tmp`, JSON.stringify(notes, null, 2) + '\n');
    renameSync(`${notesFile}.tmp`, notesFile);
    return { file, ...notes[file] };
  }

  async function add(name, bytes, note) {
    let safe = safeName(name);
    if (/\.hei[cf]$/i.test(safe)) {
      bytes = await heicToPng(bytes);
      safe = `${parse(safe).name}.png`;
    }
    const info = await inspect(bytes); // Throws if it is not a picture
    const extensions = FORMAT_EXTENSIONS[info.format];
    if (!extensions) throw new Error(`Unsupported picture type: ${info.format}`);
    if (!extensions.includes(extname(safe).toLowerCase())) {
      safe = `${parse(safe).name}${extensions[0]}`;
    }

    const same = files().find((file) => readFileSync(join(dir, file)).equals(bytes));
    if (same) return { ...update(same, note ? { note } : {}), ...info, alreadyHere: true };

    const { name: stem, ext } = parse(safe);
    for (let n = 1; ; n++) {
      const file = n === 1 ? safe : `${stem} (${n})${ext}`;
      try {
        writeFileSync(join(dir, file), bytes, { flag: 'wx' }); // Never replaces a picture
      } catch (error) {
        if (error.code === 'EEXIST') continue;
        throw error;
      }
      return { ...update(file, { note, addedAt: new Date().toISOString() }), ...info };
    }
  }

  function list() {
    const notes = readNotes();
    return files()
      .map((file) => ({ file, note: '', status: 'waiting', addedAt: '', ...notes[file] }))
      .sort((a, b) => b.addedAt.localeCompare(a.addedAt) || a.file.localeCompare(b.file));
  }

  return { dir, add, update, list, has: (file) => files().includes(file) };
}
