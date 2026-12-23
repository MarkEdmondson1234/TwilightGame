/**
 * Pixi keeps one draw list per render group and rebuilds all of it when anything
 * inside is shown, hidden or re-sorted. With everything in one group, each
 * snowflake rebuilt the whole village. Nothing looks wrong when this breaks: the
 * game is only slower, so it is checked here.
 */
import * as PIXI from 'pixi.js';
import { expect, it } from 'vitest';
import { TileLayer } from '../utils/pixi/TileLayer';
import { WeatherLayer } from '../utils/pixi/WeatherLayer';

it('keeps weather and ground tiles out of the scene\'s own draw list', () => {
  const layers = [new WeatherLayer(800, 600, 1), new TileLayer()];
  for (const layer of layers) {
    expect(layer.getContainer().isRenderGroup, layer.constructor.name).toBe(true);
  }

  // What that buys: a particle appearing leaves the scene's list alone.
  const stage = new PIXI.Container({ isRenderGroup: true });
  const weather = layers[0]!.getContainer();
  const flake = new PIXI.Sprite();
  flake.visible = false;
  weather.addChild(flake);
  stage.addChild(weather);
  stage.renderGroup.structureDidChange = false;
  flake.visible = true;
  expect(stage.renderGroup.structureDidChange).toBe(false);
  expect(weather.renderGroup.structureDidChange).toBe(true);
});
