/** @vitest-environment node */
/**
 * The "Add art" page takes files from other devices, with no login. It must
 * never lose or replace a picture, write outside incoming-art/, or accept
 * anything sent by another website.
 */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createArtServer } from '../scripts/art-inbox/server.mjs';

const picture = (r: number, alpha: number, size = 600) =>
  sharp({
    create: { width: size, height: size, channels: 4, background: { r, g: 0, b: 0, alpha } },
  })
    .png()
    .toBuffer();

let dir: string;
let inbox: string;
let server: Server;
let base: string;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'art-inbox-test-'));
  inbox = join(dir, 'inbox');
  mkdirSync(join(dir, 'preview'));
  writeFileSync(join(dir, 'preview', 'index.html'), 'the game');
  writeFileSync(join(dir, 'preview', 'sw.js'), 'worker');
  writeFileSync(join(dir, 'secret.txt'), 'secret');
  mkdirSync(join(dir, 'game', 'npcs'), { recursive: true });
  writeFileSync(join(dir, 'game', 'npcs', 'owl.png'), await picture(5, 0.5));
  server = createArtServer({
    inboxDir: inbox,
    previewDir: join(dir, 'preview'),
    gameArtDir: join(dir, 'game'),
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
  server.close();
  rmSync(dir, { recursive: true, force: true });
});

const send = (name: string, bytes: Buffer, note = '', headers = { 'X-Art-Inbox': '1' } as object) =>
  fetch(`${base}/api/art?${new URLSearchParams({ name, note })}`, {
    method: 'POST',
    headers: headers as Record<string, string>,
    body: new Uint8Array(bytes),
  });

/** fetch() tidies paths and will not set Host, so ask by hand. */
const raw = (path: string, host = 'localhost') =>
  new Promise<number>((done, fail) => {
    request(`${base}`, { path, headers: { Host: host } }, (res) => {
      res.resume();
      done(res.statusCode ?? 0);
    })
      .on('error', fail)
      .end();
  });

describe('art inbox', () => {
  it('keeps the original bytes and the note, and never replaces a picture', async () => {
    const first = await picture(10, 0.5);
    const second = await picture(20, 0.5);
    await send('Maypole.PNG', first, 'for spring');
    expect((await (await send('Maypole.PNG', second)).json()).file).toBe('Maypole (2).PNG');
    expect((await (await send('again.png', first)).json()).alreadyHere).toBe(true);
    expect(readFileSync(join(inbox, 'Maypole.PNG')).equals(first)).toBe(true);
    const { art } = await (await fetch(`${base}/api/art`)).json();
    expect(art).toHaveLength(2);
    expect(art.find((item: { file: string }) => item.file === 'Maypole.PNG').note).toBe(
      'for spring'
    );
  });

  it('warns about a missing see-through background and a small picture', async () => {
    const result = await (await send('photo.png', await picture(30, 1, 100))).json();
    expect(result.warnings).toHaveLength(2);
  });

  it('stays inside its folder and takes only pictures', async () => {
    const result = await (await send('../../escape.png', await picture(40, 0.5))).json();
    expect(result.file).toBe('escape.png');
    expect((await send('bad.png', Buffer.from('not a picture'))).status).toBe(400);
    expect(readdirSync(dir).sort()).toEqual(['game', 'inbox', 'preview', 'secret.txt']);
    expect(await raw('/TwilightGame/..%2fsecret.txt')).toBe(404);
    expect(await raw('/thumb/..%2f..%2fsecret.txt')).toBe(404);
    expect(await raw('/game-thumb/npcs/..%2f..%2fsecret.txt')).toBe(404);
    expect(await raw('/original/..%2f..%2fsecret.txt')).toBe(404);
    expect(await raw('/original/notes.json')).toBe(404);
    expect(await raw('/game-original/npcs/..%2f..%2fsecret.txt')).toBe(404);
  });

  it('refuses other websites', async () => {
    expect((await send('x.png', await picture(50, 0.5), '', {})).status).toBe(403);
    expect(await raw('/', 'evil.example')).toBe(403);
    expect(await raw('/', 'my-rig.tail1234.ts.net:8461')).toBe(200);
  });

  it('lists the art already in the game', async () => {
    const folders = await (await fetch(`${base}/api/game-art`)).json();
    expect(folders).toEqual([{ name: 'npcs', files: ['npcs/owl.png'] }]);
    expect(await raw('/game-thumb/npcs/owl.png')).toBe(200);
  });

  it('gives back originals untouched, so they can be sent on for changes', async () => {
    const bytes = async (path: string) =>
      Buffer.from(await (await fetch(`${base}${path}`)).arrayBuffer());
    const original = await picture(77, 0.5, 1500);
    await send('big one.png', original);
    expect((await bytes('/original/big%20one.png')).equals(original)).toBe(true);
    const owl = readFileSync(join(dir, 'game', 'npcs', 'owl.png'));
    expect((await bytes('/game-original/npcs/owl.png')).equals(owl)).toBe(true);
  });

  it('serves the preview, without its service worker', async () => {
    expect(await (await fetch(`${base}/TwilightGame/`)).text()).toBe('the game');
    expect(await raw('/TwilightGame/sw.js')).toBe(404);
  });
});
