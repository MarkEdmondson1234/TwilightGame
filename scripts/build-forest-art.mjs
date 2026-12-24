#!/usr/bin/env node
/**
 * PLACEHOLDER ART for the forest: the thicket between the trails, the waystone,
 * and fireflies.
 *
 * Nobody has drawn these yet, so they are made from the game's own hand-drawn
 * hawthorns, stepping stones and ferns. To replace one, drop the real drawing
 * over the same file and run `npm run optimize-assets`. Do not re-run this
 * script afterwards: it would overwrite the drawing.
 *
 * Usage: node scripts/build-forest-art.mjs
 */
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

const TILES = 'public/assets/tiles';
const OUT = `${TILES}/thicket`;
const SIZE = 1024;
mkdirSync(OUT, { recursive: true });
const clear = (width, height) =>
  sharp({ create: { width, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } });
const svg = (w, h, body) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`);
/** Repeatable, so running this twice gives the same pictures. */
function random(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** The leafy top of a hawthorn, without its trunk. */
async function crown(file) {
  const tree = await sharp(`${TILES}/hawthorn_bush/${file}.png`).trim().png().toBuffer();
  const { width, height } = await sharp(tree).metadata();
  const tall = Math.round(height * 0.74);
  // Cut across, its base is a straight line; round it off.
  const round = svg(
    width,
    tall,
    `<path d="M0 0H${width}V${tall * 0.6}C${width} ${tall * 0.9} ${width * 0.75} ${tall} ${width / 2} ${tall}S0 ${tall * 0.9} 0 ${tall * 0.6}Z"/>`
  );
  return sharp(await sharp(tree).extract({ left: 0, top: 0, width, height: tall }).toBuffer())
    .composite([{ input: round, blend: 'dest-in' }])
    .png()
    .toBuffer();
}

/** Snow lying on the upper side of a crown. */
async function snowy(image, lean) {
  const { width, height } = await sharp(image).metadata();
  const drifts = svg(
    width,
    height,
    `<defs><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="${width * 0.16}"/></filter></defs>
    <g filter="url(#s)" fill="#e9f0f6"><ellipse cx="${width * lean}" cy="${height * 0.24}" rx="${width * 0.24}" ry="${height * 0.17}"/>
    <ellipse cx="${width * (1.1 - lean)}" cy="${height * 0.55}" rx="${width * 0.13}" ry="${height * 0.06}"/></g>`
  );
  const bare = await sharp(image).modulate({ saturation: 0.55, brightness: 1.1 }).toBuffer();
  const top = await sharp(drifts).composite([{ input: bare, blend: 'dest-in' }]).png().toBuffer();
  return sharp(bare).composite([{ input: top }]).png().toBuffer();
}

const green = await crown('hawthorn_summer');
const blossom = await crown('hawthorn_spring');
const rust = await crown('hawthorn_autumn');
const tone = (image, options) => sharp(image).modulate(options).png().toBuffer();
const SEASONS = {
  spring: {
    ground: '#24431f',
    crowns: [await tone(green, { brightness: 1.12, hue: -14 }), await tone(blossom, { hue: -10 }), green],
  },
  summer: { ground: '#1f3d22', crowns: [green, await tone(green, { hue: -16, brightness: 1.06 })] },
  autumn: {
    ground: '#4a3512',
    crowns: [
      await tone(rust, { brightness: 1.02, saturation: 1.0, hue: 26 }),
      await tone(rust, { brightness: 0.92, saturation: 1.0, hue: 12 }),
      await tone(green, { brightness: 1.25, saturation: 0.95, hue: -34 }),
      await tone(green, { brightness: 1.12, hue: -16 }),
    ],
  },
  winter: { ground: '#3c4c46', crowns: [await snowy(green, 0.36), await snowy(green, 0.62), await tone(green, { saturation: 0.5, brightness: 1.15 })] },
};

for (const [season, { ground, crowns }] of Object.entries(SEASONS)) {
  const rng = random(11);
  const clump = async (size, light) => {
    const image = sharp(crowns[Math.floor(rng() * crowns.length)]);
    if (rng() < 0.5) image.flop();
    return sharp(await image.resize(size, size, { fit: 'inside' }).toBuffer())
      .modulate({ brightness: light })
      .png()
      .toBuffer();
  };

  // The middle: crowns packed in rows, shaded, and wrapped so that it repeats.
  const layers = [];
  const ROWS = 9;
  const ACROSS = 7;
  for (let row = 0; row < ROWS; row++) {
    for (let i = 0; i < ACROSS; i++) {
      const size = Math.round(200 + rng() * 80);
      const input = await clump(size, 0.62 + rng() * 0.16);
      const x = Math.round(((i + (row % 2) / 2 + rng() * 0.8) * SIZE) / ACROSS);
      const y = Math.round(((row + rng() * 1.1) * SIZE) / ROWS);
      for (const dy of [0, -SIZE]) for (const dx of [0, -SIZE]) layers.push({ input, x: x + dx, y: y + dy });
    }
  }
  layers.sort((a, b) => a.y - b.y);
  // Sharp cannot paste off the edge, so paste on a larger sheet and cut out the middle.
  const PAD = 300;
  const sheet = await sharp({
    create: { width: SIZE + PAD * 2, height: SIZE + PAD * 2, channels: 4, background: ground },
  })
    .composite(
      layers
        .filter(({ x, y }) => x > -PAD && y > -PAD)
        .map(({ input, x, y }) => ({ input, left: x + PAD, top: y + PAD }))
    )
    .png()
    .toBuffer();
  await sharp(sheet)
    .extract({ left: PAD, top: PAD, width: SIZE, height: SIZE })
    .removeAlpha()
    .png()
    .toFile(`${OUT}/thicket_${season}.png`);

  // The edge: nine separate crowns, three by three.
  const CELL = 256;
  const nine = [];
  for (let i = 0; i < 9; i++) {
    const size = CELL - 12;
    const input = await clump(size, 0.98 + rng() * 0.22);
    const { width, height } = await sharp(input).metadata();
    nine.push({
      input,
      left: (i % 3) * CELL + Math.round((CELL - width) / 2),
      top: Math.floor(i / 3) * CELL + Math.round((CELL - height) / 2),
    });
  }
  await clear(CELL * 3, CELL * 3).composite(nine).png().toFile(`${OUT}/thicket_edge_${season}.png`);
}

// Waystone: one of the grey stepping stones stood on end, with a glowing spiral.
{
  const [W, H] = [1024, 1024];
  const rock = await sharp(
    await sharp(`${TILES}/stepping_stones_2.png`)
      .extract({ left: 20, top: 180, width: 860, height: 640 })
      .rotate(90, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .toBuffer()
  )
    .trim()
    .resize(430, 760, { fit: 'fill' })
    .png()
    .toBuffer();
  const fern = await sharp(await sharp(`${TILES}/forest_fern3.png`).trim().toBuffer())
    .resize(330, 330, { fit: 'inside' })
    .png()
    .toBuffer();
  let spiral = '';
  for (let t = 0; t <= 5.2 * Math.PI; t += 0.12) {
    const r = 9 + t * 6.2;
    spiral += `${spiral ? 'L' : 'M'}${(512 + Math.cos(t) * r).toFixed(1)} ${(440 + Math.sin(t) * r).toFixed(1)} `;
  }
  const rune = svg(
    W,
    H,
    `<defs><filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="16"/></filter></defs>
    <path d="${spiral}" fill="none" stroke="#8ff5d2" stroke-width="30" opacity=".75" filter="url(#b)"/>
    <path d="${spiral}" fill="none" stroke="#dcfff2" stroke-width="13" stroke-linecap="round"/>`
  );
  await clear(W, H)
    .composite([
      {
        input: svg(W, H, '<ellipse cx="512" cy="900" rx="300" ry="62" fill="#10170c" opacity=".35"/>'),
      },
      { input: rock, left: 297, top: 150 },
      { input: rune },
      { input: fern, left: 352, top: 740 },
      { input: fern, left: 180, top: 690 },
      { input: await sharp(fern).flop().toBuffer(), left: 530, top: 700 },
    ])
    .png()
    .toFile(`${TILES}/waystone.png`);
}

// Fireflies: a handful of lights, each going round its own small loop.
{
  const [S, FRAMES] = [256, 16];
  const rng = random(5);
  const flies = Array.from({ length: 7 }, () => ({
    x: 50 + rng() * 156,
    y: 40 + rng() * 170,
    across: 12 + rng() * 24,
    down: 10 + rng() * 20,
    phase: rng() * Math.PI * 2,
    way: rng() < 0.5 ? 1 : -1,
  }));
  const frames = [];
  for (let f = 0; f < FRAMES; f++) {
    const turn = (f / FRAMES) * Math.PI * 2;
    const dots = flies
      .map(({ x, y, across, down, phase, way }) => {
        const cx = x + Math.cos(turn * way + phase) * across;
        const cy = y + Math.sin(turn * way + phase) * down;
        const glow = 0.45 + 0.55 * Math.max(0, Math.sin(turn + phase * 3));
        const r = (2 + 3.5 * glow).toFixed(1);
        return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${glow > 0.7 ? '#fbffb8' : '#d8f06a'}"/>`;
      })
      .join('');
    frames.push(await sharp(svg(S, S, dots)).png().toBuffer());
  }
  await sharp(frames, { join: { animated: true } })
    .gif({ delay: Array(FRAMES).fill(160), loop: 0 })
    .toFile('public/assets/animations/fireflies.gif');
}
console.log('Forest placeholder art written');
