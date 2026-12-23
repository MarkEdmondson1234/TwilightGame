import * as PIXI from 'pixi.js';
import { afterEach, expect, it, vi } from 'vitest';
import { BackgroundImageLayer } from '../utils/pixi/BackgroundImageLayer';
import { textureManager } from '../utils/TextureManager';
import { npcManager } from '../NPCManager';
import { TimeManager } from '../utils/TimeManager';
import { TIMING } from '../constants';
import { mumsKitchen } from '../maps/definitions/mumsKitchen';
import { seaSide } from '../maps/definitions/seaSide';

afterEach(() => vi.restoreAllMocks());

it('shares an in-flight room load across resize requests and registers NPCs once', async () => {
  let resolve!: (texture: PIXI.Texture) => void;
  // The real manager joins this head start to the load below.
  vi.spyOn(textureManager, 'requestTexture').mockImplementation(() => {});
  vi.spyOn(textureManager, 'getTexture').mockReturnValue(undefined);
  const load = vi.spyOn(textureManager, 'loadTexture').mockImplementation(
    () =>
      new Promise((done) => {
        resolve = done;
      })
  );
  vi.spyOn(npcManager, 'getNPCsForMap').mockReturnValue([]);
  const register = vi.spyOn(npcManager, 'registerNPCs').mockImplementation(() => {});
  const layer = new BackgroundImageLayer();
  const stage = new PIXI.Container();
  layer.setStage(stage);
  try {
    const first = layer.loadLayers(mumsKitchen, mumsKitchen.id);
    const second = layer.loadLayers(mumsKitchen, mumsKitchen.id);
    layer.setScalingConfig({
      viewportScale: 1,
      referenceWidth: 1280,
      referenceHeight: 720,
      viewportWidth: 844 / 0.75,
      viewportHeight: 390 / 0.75,
    });
    resolve(PIXI.Texture.WHITE);
    await Promise.all([first, second]);
    expect(load).toHaveBeenCalledTimes(1);
    expect(stage.children).toHaveLength(1);
    expect(register).toHaveBeenCalledTimes(1);
  } finally {
    layer.dispose();
    stage.destroy();
  }
});

it('discards a late room image after leaving, including its NPC registration', async () => {
  let resolve!: (texture: PIXI.Texture) => void;
  vi.spyOn(textureManager, 'getTexture').mockReturnValue(undefined);
  vi.spyOn(textureManager, 'loadTexture').mockImplementation(
    () =>
      new Promise((done) => {
        resolve = done;
      })
  );
  const register = vi.spyOn(npcManager, 'registerNPCs').mockImplementation(() => {});
  const layer = new BackgroundImageLayer();
  const stage = new PIXI.Container();
  layer.setStage(stage);
  try {
    const pending = layer.loadLayers(mumsKitchen, mumsKitchen.id);
    layer.clear();
    resolve(PIXI.Texture.WHITE);
    await pending;
    expect(stage.children).toHaveLength(0);
    expect(register).not.toHaveBeenCalled();
  } finally {
    layer.dispose();
    stage.destroy();
  }
});

it('downloads only the sky for this hour, and keeps it up until the next one has arrived', async () => {
  vi.useFakeTimers();
  let hour = 12;
  vi.spyOn(TimeManager, 'getCurrentTime').mockImplementation(
    () => ({ hour, season: 'Summer', timeOfDay: 'Day', day: 1, year: 0 }) as never
  );
  vi.spyOn(npcManager, 'getNPCsForMap').mockReturnValue([]);
  vi.spyOn(npcManager, 'registerNPCs').mockImplementation(() => {});
  vi.spyOn(textureManager, 'requestTexture').mockImplementation(() => {});
  const ready = new Map<string, PIXI.Texture>();
  const waiting = new Map<string, (texture: PIXI.Texture) => void>();
  vi.spyOn(textureManager, 'getTexture').mockImplementation((url) => ready.get(url));
  const load = vi
    .spyOn(textureManager, 'loadTexture')
    .mockImplementation((url) => new Promise((done) => waiting.set(url, done)));
  const arrive = async (part: string) => {
    const url = [...waiting.keys()].find((key) => key.includes(part))!;
    const texture = new PIXI.Texture({ source: PIXI.Texture.WHITE.source, label: part });
    ready.set(url, texture);
    waiting.get(url)!(texture);
    await vi.advanceTimersByTimeAsync(0);
  };
  const layer = new BackgroundImageLayer();
  const stage = new PIXI.Container();
  layer.setStage(stage);
  const showing = () =>
    stage.children.filter((child) => child.visible).map((child) => (child as PIXI.Sprite).texture.label);
  try {
    const entering = layer.loadLayers(seaSide, seaSide.id);
    await arrive('summer_day_background');
    await arrive('summer_day_layer1');
    await entering;
    expect(showing()).toEqual(['summer_day_background', 'summer_day_layer1']);
    expect(load).toHaveBeenCalledTimes(2);

    hour = 20; // sunset
    await vi.advanceTimersByTimeAsync(TIMING.TIME_LAYER_CHECK_MS * 2);
    expect(showing()).toContain('summer_day_background');
    await arrive('summer_sunset');
    expect(showing()).toEqual(['summer_day_layer1', 'summer_sunset']);
  } finally {
    layer.dispose();
    stage.destroy();
    vi.useRealTimers();
  }
});
