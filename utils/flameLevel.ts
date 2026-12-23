/**
 * How brightly a candle burns at a moment, from 0 to 1. A slow swell with small
 * quick shivers on top; `flame` gives each candle a rhythm of its own. The quick
 * part is kept shallow, so that the room wavers and never flashes.
 */
export function flameLevel(seconds: number, flame: number): number {
  const wave = (perSecond: number, offset: number) =>
    Math.sin((seconds * perSecond + flame * offset) * Math.PI * 2);
  const swell = 0.24 * wave(0.31, 0.37) + 0.14 * wave(0.83, 0.61);
  const shiver = 0.08 * wave(2.3, 0.23) + 0.04 * wave(4.1, 0.71);
  return 0.5 + swell + shiver;
}
