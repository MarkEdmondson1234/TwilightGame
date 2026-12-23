/**
 * Walking into a new area must never show people from the last one. Both layers
 * used to wait for each picture in turn and hide the old map's sprites last, so
 * on a phone the village crowd stood around in the shop for seconds.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Container, Sprite, Texture, TextureSource } from 'pixi.js';
import { NPCLayer } from '../utils/pixi/NPCLayer';
import { RemotePlayerLayer } from '../utils/pixi/RemotePlayerLayer';
import { Direction, type NPC } from '../types';
import type { RemotePlayer } from '../multiplayer/types';

const loaded = new Map<string, Texture>();
vi.mock('../utils/TextureManager', () => ({
  textureManager: {
    getTexture: (url: string) => loaded.get(url),
    loadTexture: () => new Promise(() => {}),
    getVariantScale: () => 1,
  },
}));

const arrive = (url: string): Texture => {
  const texture = new Texture({ source: new TextureSource({ width: 8, height: 8 }) });
  loaded.set(url, texture);
  return texture;
};
const npc = (id: string, sprite = `${id}.png`) =>
  ({ id, name: id, sprite, position: { x: 1, y: 1 }, direction: Direction.Down }) as NPC;

describe('changing area', () => {
  let layer: NPCLayer;
  let world: Container;
  const visible = () =>
    world.children.filter((child): child is Sprite => child instanceof Sprite && child.visible);

  beforeEach(() => {
    loaded.clear();
    layer = new NPCLayer();
    world = new Container();
    layer.setDepthContainer(world);
  });

  it('hides the old area\'s NPCs at once, before the new ones have downloaded', () => {
    arrive('mum.png');
    layer.renderNPCs([npc('mum')]);
    expect(visible()).toHaveLength(1);

    layer.renderNPCs([npc('fox')]);
    expect(visible()).toHaveLength(0);
    expect(layer.isWaitingForTexture()).toBe(true);

    const fox = arrive('fox.png');
    layer.renderNPCs([npc('fox')]);
    expect(visible().map((sprite) => sprite.texture)).toEqual([fox]);
    expect(layer.isWaitingForTexture()).toBe(false);
  });

  it('does not make one NPC wait for another', () => {
    const owl = arrive('owl.png');
    layer.renderNPCs([npc('slow'), npc('owl')]);
    expect(visible().map((sprite) => sprite.texture)).toEqual([owl]);
  });

  it('keeps an NPC on screen while their next walking frame downloads', () => {
    const standing = arrive('mary_1.png');
    layer.renderNPCs([npc('mary', 'mary_1.png')]);
    layer.renderNPCs([npc('mary', 'mary_2.png')]);
    expect(visible().map((sprite) => sprite.texture)).toEqual([standing]);
  });

  it('draws every other player without waiting, and hides them at once when they go', () => {
    const remote = new RemotePlayerLayer();
    const place = new Container();
    remote.setDepthContainer(place);
    const player = (uid: string) =>
      ({ uid, name: uid, characterId: 'character1', position: { x: 1, y: 1 }, direction: Direction.Down, animationFrame: 0, emote: null, chat: null }) as unknown as RemotePlayer;
    remote.renderRemotePlayers([player('a'), player('b')]);
    const shown = () => place.children.filter((child) => child.visible && 'text' in child);
    expect(shown()).toHaveLength(2);
    remote.renderRemotePlayers([]);
    expect(shown()).toHaveLength(0);
  });
});
