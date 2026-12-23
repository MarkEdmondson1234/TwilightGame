/**
 * LavaLight - The dark of a lava level, lit by its rivers (see utils/lavaLight).
 *
 * Two small pictures stretched over the whole level: one darkens, and one adds
 * the colour of the light. They are painted when the level is built and only
 * moved with the camera after that, unlike DarknessLayer, whose round lanterns
 * are painted and uploaded again on every frame.
 */
import * as PIXI from 'pixi.js';
import { TILE_SIZE } from '../../constants';
import type { MapDefinition } from '../../types';
import { Z_WEATHER_TINT } from '../../zIndex';
import { lavaLightMap, LIGHT } from '../lavaLight';

const DARK = [12, 5, 10];
const WARM = [255, 96, 24];
const CRYSTAL = [70, 170, 255];
const WARM_ALPHA = 0.26;
const CRYSTAL_ALPHA = 0.3;
/** The light slowly swells and sinks, as the lava does. */
const BREATH = { seconds: 5, amount: 0.16 };

export class LavaLight {
  private parent: PIXI.Container | null = null;
  private drawn = '';
  private sprites: PIXI.Sprite[] = [];

  /** The container that has the player and everybody else in it, so that they are lit too. */
  setParent(parent: PIXI.Container | null): void {
    this.clear();
    this.parent = parent;
  }

  render(map: MapDefinition, mapId: string): void {
    const darkness = map.lavaDarkness;
    if (!this.parent || darkness === undefined) return this.clear();
    // Bridges do not change the light, so the level itself is all it depends on.
    const wanted = `${mapId}:${darkness}`;
    if (wanted === this.drawn) return;
    this.clear();
    this.drawn = wanted;

    const light = lavaLightMap(map);
    const paint = (colourOf: (i: number) => [number[], number]) => {
      const canvas = document.createElement('canvas');
      canvas.width = light.width;
      canvas.height = light.height;
      const ctx = canvas.getContext('2d')!;
      const image = ctx.createImageData(light.width, light.height);
      for (let i = 0; i < light.dark.length; i++) {
        const [colour, alpha] = colourOf(i);
        for (let c = 0; c < 3; c++) image.data[i * 4 + c] = colour[c];
        image.data[i * 4 + 3] = alpha * 255;
      }
      ctx.putImageData(image, 0, 0);
      const sprite = new PIXI.Sprite(PIXI.Texture.from(canvas));
      sprite.scale.set(TILE_SIZE / LIGHT.samplesPerTile);
      sprite.position.set(-LIGHT.margin * TILE_SIZE);
      this.parent!.addChild(sprite);
      this.sprites.push(sprite);
      return sprite;
    };

    paint((i) => [DARK, light.dark[i] * darkness]).zIndex = Z_WEATHER_TINT;
    const glow = paint((i) => {
      const warm = light.warm[i] * WARM_ALPHA;
      const blue = light.crystal[i] * CRYSTAL_ALPHA;
      return blue > warm ? [CRYSTAL, blue] : [WARM, warm];
    });
    glow.zIndex = Z_WEATHER_TINT + 1;
    glow.blendMode = 'add';
    glow.onRender = () => {
      const turn = (performance.now() / 1000 / BREATH.seconds) * Math.PI * 2;
      glow.alpha = 1 - BREATH.amount * (0.5 + 0.5 * Math.sin(turn));
    };
  }

  clear(): void {
    this.drawn = '';
    for (const sprite of this.sprites) sprite.destroy({ texture: true, textureSource: true });
    this.sprites = [];
  }
}
