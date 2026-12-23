/**
 * RoomLights - painted candles and embers that flicker (ImageRoomLayer.lights).
 *
 * Each light is a soft-edged cutting of the room's own painting, added back over
 * itself with a wavering strength. So the brushstrokes of the flame and of the
 * light it throws brighten, and the dark wall between them stays dark. A plain
 * round glow on top of hand-drawn art looks stuck on.
 *
 * The cuttings are made once, on arrival; after that only their alpha changes.
 */
import * as PIXI from 'pixi.js';
import type { RoomLight } from '../../types';
import { flameLevel } from '../flameLevel';

/** Cuttings are blurred at the edge and only add light, so half the art's size is plenty. */
const CUTTING_SCALE = 0.5;

export class RoomLights {
  readonly container = new PIXI.Container();

  constructor(
    private readonly painting: PIXI.Sprite,
    lights: RoomLight[],
    /** The size the lights' positions are given in: the full painting, in pixels. */
    private readonly artWidth: number
  ) {
    this.container.label = 'room-lights';
    this.container.zIndex = painting.zIndex + 1;
    const flames = lights.flatMap((light, index) => this.cut(light, index));
    if (flames.length > 0) this.container.addChild(...flames.map(({ sprite }) => sprite));
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!still) {
      this.container.onRender = () => {
        const seconds = performance.now() / 1000;
        for (const { sprite, light, index } of flames) {
          sprite.alpha = light.strength * flameLevel(seconds, index);
        }
      };
    }
    this.follow();
  }

  /** Lie exactly over the painting. Call whenever the painting has been moved or resized. */
  follow(): void {
    this.container.position.copyFrom(this.painting.position);
    this.container.scale.set(this.painting.width / this.artWidth);
  }

  private cut(light: RoomLight, index: number) {
    const { x, y, radiusX, radiusY } = light;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(radiusX * 2 * CUTTING_SCALE);
    canvas.height = Math.ceil(radiusY * 2 * CUTTING_SCALE);
    const ctx = canvas.getContext('2d');
    const { source } = this.painting.texture;
    if (!ctx || !source.resource) return [];

    // A phone's painting is half the size, so measure in shares of its width.
    const art = source.pixelWidth / this.artWidth;
    ctx.drawImage(
      source.resource as CanvasImageSource,
      (x - radiusX) * art,
      (y - radiusY) * art,
      radiusX * 2 * art,
      radiusY * 2 * art,
      0,
      0,
      canvas.width,
      canvas.height
    );
    // Keep the middle and fade to nothing at the rim.
    ctx.globalCompositeOperation = 'destination-in';
    ctx.scale(canvas.width / 2, canvas.height / 2);
    const fade = ctx.createRadialGradient(1, 1, 0, 1, 1, 1);
    fade.addColorStop(0, 'rgba(0,0,0,1)');
    fade.addColorStop(0.5, 'rgba(0,0,0,0.75)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 2, 2);

    const sprite = new PIXI.Sprite(PIXI.Texture.from(canvas));
    sprite.anchor.set(0.5);
    sprite.position.set(x, y);
    sprite.setSize(radiusX * 2, radiusY * 2);
    sprite.blendMode = 'add';
    sprite.alpha = light.strength / 2;
    return [{ sprite, light, index }];
  }

  destroy(): void {
    this.container.onRender = null;
    this.container.destroy({ children: true, texture: true, textureSource: true });
  }
}
