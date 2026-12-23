#!/usr/bin/env node
/**
 * The private "Add art" page, and the latest preview build of the game.
 *
 *   /               add pictures to incoming-art/, with a note for each
 *   /TwilightGame/  dist-preview/, made by scripts/art-inbox/build-preview.mjs
 *
 * Listens on this computer only. The owner's other devices reach it through the
 * rig's Tailscale start page, so there is no login here: never expose it
 * publicly. See .claude/skills/add-new-art/SKILL.md.
 */
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { createStore, listGameArt } from './store.mjs';

const root = resolve(import.meta.dirname, '../..');
const MAX_BYTES = 40 * 1024 * 1024;
const PREVIEW = '/TwilightGame/';
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.md': 'text/plain; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
};

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readBody(req, limit) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new HttpError(413, 'That file is too big (the limit is 40 MB).');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export function createArtServer({ inboxDir, previewDir, gameArtDir }) {
  const store = createStore(inboxDir);
  const page = readFileSync(join(import.meta.dirname, 'page.html'));

  const json = (res, status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  };

  function previewInfo() {
    const file = join(previewDir, 'preview.json');
    return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  }

  function sendPreview(req, res, path) {
    const file = resolve(previewDir, path || 'index.html');
    // No service worker: it would keep serving an old preview.
    const allowed = file.startsWith(previewDir + sep) && path !== 'sw.js';
    const info = allowed && statSync(file, { throwIfNoEntry: false });
    if (!info || !info.isFile()) throw new HttpError(404, 'Not found');
    const headers = {
      'Content-Type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
      // Artwork keeps its name when it is redrawn, so always check for a newer one.
      'Cache-Control': 'no-cache',
      ETag: `"${info.size}-${Math.round(info.mtimeMs)}"`,
    };
    if (req.headers['if-none-match'] === headers.ETag) return res.writeHead(304, headers).end();
    res.writeHead(200, { ...headers, 'Content-Length': info.size });
    if (req.method === 'HEAD') return res.end();
    createReadStream(file)
      .on('error', () => res.destroy())
      .pipe(res);
  }

  /** The untouched file, for looking at closely or sending to the artist. */
  function sendOriginal(req, res, file) {
    res.writeHead(200, {
      'Content-Type': TYPES[extname(file).toLowerCase()],
      'Content-Length': statSync(file).size,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    if (req.method === 'HEAD') return res.end();
    createReadStream(file)
      .on('error', () => res.destroy())
      .pipe(res);
  }

  async function sendThumb(res, file, size) {
    const thumb = await sharp(file)
      .resize(size, size, { fit: 'inside', withoutEnlargement: true })
      .webp()
      .toBuffer();
    res.writeHead(200, { 'Content-Type': 'image/webp', 'Cache-Control': 'max-age=3600' });
    res.end(thumb);
  }

  async function handle(req, res) {
    // Only our own names: stops another website pointing its name at this server.
    const host = (req.headers.host ?? '').replace(/:\d+$/, '');
    if (!/^(localhost|127\.0\.0\.1|[a-z0-9-]+\.[a-z0-9-]+\.ts\.net)$/i.test(host)) {
      throw new HttpError(403, 'Unknown host');
    }
    const url = new URL(req.url, 'http://localhost');
    const path = decodeURIComponent(url.pathname);

    if (req.method === 'POST') {
      // A browser only sends this header from our own page, never from another site.
      if (req.headers['x-art-inbox'] !== '1') throw new HttpError(403, 'Not allowed');
      if (path === '/api/art') {
        const bytes = await readBody(req, MAX_BYTES);
        const note = (url.searchParams.get('note') ?? '').slice(0, 1000);
        try {
          return json(res, 200, await store.add(url.searchParams.get('name') ?? '', bytes, note));
        } catch (error) {
          console.error('Could not add picture:', error);
          throw new HttpError(400, 'That file could not be read as a picture.');
        }
      }
      if (path === '/api/note') {
        const { file, note } = JSON.parse((await readBody(req, 10_000)).toString());
        if (!store.has(file)) throw new HttpError(404, 'Not found');
        return json(res, 200, store.update(file, { note: String(note).slice(0, 1000) }));
      }
      throw new HttpError(404, 'Not found');
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Not allowed');

    if (path === '/') {
      res.writeHead(200, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-cache' });
      return res.end(page);
    }
    if (path === '/api/art') return json(res, 200, { art: store.list(), preview: previewInfo() });
    const sent = path.match(/^\/(thumb|original)\/(.+)$/);
    if (sent) {
      if (!store.has(sent[2])) throw new HttpError(404, 'Not found');
      const file = join(store.dir, sent[2]);
      return sent[1] === 'thumb' ? sendThumb(res, file, 320) : sendOriginal(req, res, file);
    }
    if (path === '/api/game-art') return json(res, 200, listGameArt(gameArtDir));
    const inGame = path.match(/^\/game-(thumb|original)\/(.+)$/);
    if (inGame) {
      if (!listGameArt(gameArtDir).some((folder) => folder.files.includes(inGame[2]))) {
        throw new HttpError(404, 'Not found');
      }
      const file = join(gameArtDir, inGame[2]);
      return inGame[1] === 'thumb' ? sendThumb(res, file, 288) : sendOriginal(req, res, file);
    }
    if (path === PREVIEW.slice(0, -1)) return res.writeHead(302, { Location: PREVIEW }).end();
    if (path.startsWith(PREVIEW)) return sendPreview(req, res, path.slice(PREVIEW.length));
    throw new HttpError(404, 'Not found');
  }

  return createServer((req, res) => {
    handle(req, res).catch((error) => {
      if (!(error instanceof HttpError)) console.error(req.method, req.url, error);
      if (res.headersSent) return res.destroy();
      json(res, error.status ?? 500, {
        error: error instanceof HttpError ? error.message : 'Something went wrong.',
      });
    });
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2]);
  if (!port) throw new Error('Usage: node scripts/art-inbox/server.mjs <port>');
  createArtServer({
    inboxDir: join(root, 'incoming-art'),
    previewDir: join(root, 'dist-preview'),
    gameArtDir: join(root, 'public/assets'),
  }).listen(port, '127.0.0.1', () => console.log(`Art inbox on http://127.0.0.1:${port}/`));
}
