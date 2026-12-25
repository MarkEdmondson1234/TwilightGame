/**
 * Other players' names and speech are drawn in the world, so they would be in
 * the picture sent with "Report a problem" if they were not hidden for it.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { Container, Text } from 'pixi.js';
import { Direction } from '../types';
import type { RemotePlayer } from '../multiplayer/types';

vi.mock('../utils/TextureManager', () => ({
  textureManager: { getTexture: () => undefined, getVariantScale: () => 1 },
}));
import { RemotePlayerLayer } from '../utils/pixi/RemotePlayerLayer';
import { hidePrivate, setPictureSource, takeReportPicture } from '../utils/reportPicture';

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
