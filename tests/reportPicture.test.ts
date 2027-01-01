/**
 * Other players' names and speech are drawn in the world, so they would be in
 * the picture sent with "Report a problem" if they were not hidden for it.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Container, RenderTexture, Text } from 'pixi.js';
import { Direction } from '../types';
import type { RemotePlayer } from '../multiplayer/types';

vi.mock('../utils/TextureManager', () => ({
  textureManager: { getTexture: () => undefined, getVariantScale: () => 1 },
}));
import { RemotePlayerLayer } from '../utils/pixi/RemotePlayerLayer';
import { captureGameViewport, setPictureSource } from '../utils/cameraCapture';
import { hidePrivate, takeReportPicture } from '../utils/reportPicture';

const shownText = (node: Container): string[] =>
  node.visible
    ? [...(node instanceof Text ? [node.text] : []), ...node.children.flatMap(shownText)]
    : [];

describe('the picture', () => {
  it("hides other players' names, then puts them back", () => {
    const world = new Container();
    const layer = new RemotePlayerLayer();
    layer.setDepthContainer(world);
    layer.renderRemotePlayers([
      {
        uid: 'a',
        name: 'Marigold',
        position: { x: 1, y: 1 },
        direction: Direction.Down,
        characterId: 'character1',
        emote: null,
        chat: null,
      } as unknown as RemotePlayer,
    ]);
    expect(shownText(world)).toEqual(['Marigold']);
    const restore = hidePrivate(world);
    expect(shownText(world)).toEqual([]);
    restore();
    expect(shownText(world)).toEqual(['Marigold']);
  });

  it('is labelled everywhere words are drawn in the world', () => {
    // The Yule bubble names villagers, not players; placed items write their emoji.
    const safe = ['ThoughtBubbleLayer.ts', 'PlacedItemsLayer.ts'];
    const folder = join(__dirname, '../utils/pixi');
    const unlabelled = readdirSync(folder, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.ts') && !safe.includes(file))
      .filter((file) => {
        const code = readFileSync(join(folder, file), 'utf8');
        return /new (PIXI\.)?(Text|BitmapText|HTMLText)\(|\.fillText\(/.test(code) && !code.includes('PRIVATE_LABEL');
      });
    expect(unlabelled, 'give these PRIVATE_LABEL (utils/reportPicture.ts), or list them as safe').toEqual([]);
  });

  it('is simply absent when there is no world to photograph', async () => {
    setPictureSource(null);
    await expect(takeReportPicture()).resolves.toBeNull();
  });
});

describe('world screenshots', () => {
  afterEach(() => {
    setPictureSource(null);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function setup() {
    const stage = new Container();
    stage.scale.set(2);
    const name = stage.addChild(new Container({ label: 'player-private' }));
    const texture = RenderTexture.create({ width: 800, height: 450 });
    const create = vi.spyOn(RenderTexture, 'create').mockReturnValue(texture);
    const destroy = vi.spyOn(texture, 'destroy');
    const pixels = { width: 1600, height: 900 };
    const canvas = { ...pixels } as HTMLCanvasElement;
    const extract = vi.fn(() => pixels);
    const render = vi.fn(() => name.visible);
    const renderer = {
      screen: { width: 800, height: 450 },
      resolution: 2,
      background: { color: 0x302820 },
      render,
      extract: { canvas: extract },
    };
    setPictureSource({ stage, canvas, renderer } as unknown as Parameters<typeof setPictureSource>[0]);
    const drawImage = vi.fn();
    const blob = new Blob();
    const output = {
      getContext: () => ({ drawImage }),
      toDataURL: vi.fn(() => 'jpeg'),
      toBlob: (done: BlobCallback) => done(blob),
    };
    vi.stubGlobal('document', { createElement: () => output });
    return { stage, name, texture, create, destroy, pixels, canvas, extract, render, drawImage, blob };
  }

  it('captures the zoomed viewport into a temporary texture for inventory photos', async () => {
    const shot = setup();
    await expect(captureGameViewport(shot.canvas)).resolves.toBe('jpeg');
    expect(shot.create).toHaveBeenCalledWith(expect.objectContaining({
      width: 800, height: 450, resolution: 2,
    }));
    expect(shot.render).toHaveBeenCalledWith(expect.objectContaining({
      container: shot.stage, target: shot.texture, clearColor: 0x302820,
    }));
    expect(shot.render).toHaveReturnedWith(true);
    expect(shot.extract).toHaveBeenCalledWith(shot.texture);
    expect(shot.drawImage.mock.calls[0][0]).toBe(shot.pixels);
    expect(shot.drawImage).toHaveBeenCalledWith(shot.pixels, 0, 0, 400, 225);
    expect(shot.destroy).toHaveBeenCalledWith(true);
  });

  it('renders reports with names hidden and restores them afterwards', async () => {
    const shot = setup();
    await expect(takeReportPicture()).resolves.toBe(shot.blob);
    expect(shot.render).toHaveReturnedWith(false);
    expect(shot.name.visible).toBe(true);
    expect(shot.drawImage).toHaveBeenCalledWith(shot.pixels, 0, 0, 1280, 720);
  });

  it('restores names and frees the texture even when readback fails', async () => {
    const shot = setup();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    shot.extract.mockImplementation(() => { throw new Error('lost context'); });
    await expect(takeReportPicture()).resolves.toBeNull();
    expect(shot.name.visible).toBe(true);
    expect(shot.destroy).toHaveBeenCalledWith(true);
  });
});
