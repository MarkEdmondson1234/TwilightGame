#!/usr/bin/env node
/**
 * PLACEHOLDER ART for the lava levels: cooled rock, molten sea, stone bridge,
 * crystal cave.
 *
 * Nobody has drawn these yet, so they are made from the game's own hand-drawn
 * lava floor, lava lake, cave floor, mine entrance and crystal. To replace one,
 * drop the real drawing over the same file in public/assets/tiles/lava/ and run
 * `npm run optimize-assets`. Do not re-run this script afterwards: it would
 * overwrite the drawing.
 *
 * Usage: node scripts/build-lava-art.mjs
 */
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

const TILES = 'public/assets/tiles';
const OUT = `${TILES}/lava`;
const SIZE = 1024;
mkdirSync(OUT, { recursive: true });
const clear = (width, height) =>
  sharp({ create: { width, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } });
const svg = (w, h, body) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`);

// Cooled rock: the lava floor with its glowing cracks gone dark, so that it
// cannot be mistaken for the lava you must not walk into.
{
  const { data, info } = await sharp(`${TILES}/lava_floor_tileable.png`)
    .resize(SIZE, SIZE)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  for (let p = 0; p < data.length; p += 3) {
    const [r, g, b] = [data[p], data[p + 1], data[p + 2]];
    const heat = Math.min(1, Math.max(0, (r - (g + b) / 2 - 30) / 90));
    const cold = [30, 20, 24];
    const rock = [r * 0.95 + 26, g * 0.95 + 22, b * 0.95 + 26];
    for (let k = 0; k < 3; k++) data[p + k] = Math.min(255, rock[k] * (1 - heat) + cold[k] * heat);
  }
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 3 } })
    .png()
    .toFile(`${OUT}/lava_rock_tileable.png`);
}

// Molten sea: the middle of the lava lake. To make it repeat, it is faded near
// its edges into a copy of itself moved half way across, whose own edges fall
// where the first one is solid.
{
  const { data } = await sharp(`${TILES}/lava_lake01.png`)
    .extract({ left: 270, top: 470, width: 420, height: 300 })
    .resize(SIZE, SIZE, { fit: 'cover' })
    .modulate({ brightness: 1.25, saturation: 1.05 })
    .flatten({ background: '#c03a0c' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(data.length);
  const ease = (t) => t * t * (3 - 2 * t);
  const solid = (i) => ease(Math.min(1, Math.min(i, SIZE - 1 - i) / (SIZE * 0.22)));
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const weight = solid(x) * solid(y);
      const here = (y * SIZE + x) * 3;
      const moved = (((y + SIZE / 2) % SIZE) * SIZE + ((x + SIZE / 2) % SIZE)) * 3;
      for (let k = 0; k < 3; k++) {
        out[here + k] = data[here + k] * weight + data[moved + k] * (1 - weight);
      }
    }
  }
  await sharp(out, { raw: { width: SIZE, height: SIZE, channels: 3 } })
    .png()
    .toFile(`${OUT}/lava_sea_tileable.png`);
}

// Stone bridge, running left to right: slabs cut from the cave floor.
{
  const [w, h] = [512, 400];
  const slabs = [
    'M14 52 L118 40 L128 352 L22 364 Z',
    'M136 34 L246 46 L240 368 L140 358 Z',
    'M256 48 L372 36 L380 360 L252 366 Z',
    'M388 42 L496 54 L490 352 L392 366 Z',
  ];
  const paths = slabs.map((d) => `<path d="${d}"/>`).join('');
  const crayon = `<filter id="c" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="16"/></filter>`;
  const mask = svg(
    w,
    h,
    `${crayon}<g filter="url(#c)" fill="#fff" stroke="#fff" stroke-width="10" stroke-linejoin="round">${paths}</g>`
  );
  const stone = await sharp(`${TILES}/mine_floor.png`)
    .resize(1400, 1400)
    .extract({ left: 200, top: 300, width: w, height: h })
    .modulate({ brightness: 1.5, saturation: 0.7 })
    .ensureAlpha()
    .composite([{ input: mask, blend: 'dest-in' }])
    .png()
    .toBuffer();
  await clear(w, h)
    .composite([
      {
        input: await sharp(
          svg(
            w,
            h,
            `${crayon}<g filter="url(#c)" transform="translate(0 14)" fill="#1c0d0c" stroke="#1c0d0c" stroke-width="14" stroke-linejoin="round" opacity=".75">${paths}</g>`
          )
        ).toBuffer(),
      },
      { input: stone },
      {
        input: svg(
          w,
          h,
          `${crayon}<g filter="url(#c)" fill="none" stroke="#2a1d20" stroke-width="10" stroke-linejoin="round">${paths}</g>`
        ),
      },
    ])
    .png()
    .toFile(`${OUT}/lava_bridge.png`);
}

// Crystal cave: the mine entrance in dark rock, lit from inside, crystals at its feet.
{
  const crystal = async (size, tint) =>
    sharp(await sharp(`${TILES}/mine_crystal.png`).trim().toBuffer())
      .resize(size, size, { fit: 'inside' })
      .tint(tint)
      .modulate({ brightness: 1.35, saturation: 1.4 })
      .png()
      .toBuffer();
  const base = await sharp(`${TILES}/mine_entrance.png`)
    .resize(SIZE, SIZE)
    .modulate({ brightness: 0.78, saturation: 0.8 })
    .toBuffer();
  const glow = svg(
    SIZE,
    SIZE,
    `<defs><radialGradient id="g"><stop offset="0" stop-color="#d8fbff" stop-opacity=".95"/><stop offset=".45" stop-color="#6fd6ff" stop-opacity=".6"/><stop offset="1" stop-color="#3aa0ff" stop-opacity="0"/></radialGradient></defs><ellipse cx="537" cy="560" rx="125" ry="150" fill="url(#g)"/>`
  );
  await sharp(base)
    .composite([
      { input: glow },
      { input: await crystal(230, '#7fe3ff'), left: 150, top: 500 },
      { input: await crystal(200, '#b9a2ff'), left: 660, top: 520 },
    ])
    .png()
    .toFile(`${OUT}/mine_entrance_crystal.png`);
}
console.log('Lava placeholder art written');
