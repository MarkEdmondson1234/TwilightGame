#!/usr/bin/env node
/**
 * PLACEHOLDER ART for the mines: ore rocks, minerals, pickaxes, small creatures.
 *
 * Nobody has drawn these yet, so they are composited from the game's own
 * hand-drawn rock, crystal, toadstool and cave-wall art, with ore, faces and
 * tools added as vector shapes. To replace one, drop the real drawing over the
 * same file in public/assets/ and run `npm run optimize-assets`. Do not re-run
 * this script afterwards: it would overwrite the drawing.
 *
 * Usage: node scripts/build-mine-art.mjs
 */
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

const SRC = 'public/assets';
const TILES = `${SRC}/tiles/mine`;
const ITEMS = `${SRC}/items/minerals`;
const NPCS = `${SRC}/npcs/mine_creatures`;
const SIZE = 512;
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };
for (const dir of [TILES, ITEMS, NPCS]) mkdirSync(dir, { recursive: true });

/** An existing drawing, trimmed of padding, centred and standing on the bottom of a square. */
async function cutout(file, { width = SIZE * 0.92, height = SIZE * 0.92, modulate, tint, bottom = 20 } = {}) {
  // Trim in its own pass: sharp applies resize before trim within one pipeline.
  const trimmed = await sharp(`${SRC}/${file}`).ensureAlpha().trim().toBuffer();
  let art = sharp(trimmed).resize(Math.round(width), Math.round(height), { fit: 'inside' });
  if (tint) art = art.tint(tint);
  if (modulate) art = art.modulate(modulate);
  const { data, info } = await art.png().toBuffer({ resolveWithObject: true });
  const left = Math.round((SIZE - info.width) / 2);
  const top = SIZE - info.height - bottom;
  const image = await sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: CLEAR } })
    .composite([{ input: data, left, top }])
    .png()
    .toBuffer();
  return { image, box: { left, top, width: info.width, height: info.height } };
}

/** Each separate drawing in a picture that holds several, biggest first. */
async function separate(file) {
  const { data, info } = await sharp(`${SRC}/${file}`)
    .ensureAlpha()
    .resize(700, 700, { fit: 'inside' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const owner = new Int32Array(width * height);
  const found = [];
  for (let start = 0; start < owner.length; start++) {
    if (owner[start] || data[start * 4 + 3] < 60) continue;
    const id = found.length + 1;
    const pixels = [start];
    owner[start] = id;
    for (let k = 0; k < pixels.length; k++) {
      const p = pixels[k];
      const x = p % width;
      for (const q of [x > 0 && p - 1, x < width - 1 && p + 1, p - width, p + width]) {
        if (q === false || q < 0 || q >= owner.length) continue;
        if (owner[q] || data[q * 4 + 3] < 60) continue;
        owner[q] = id;
        pixels.push(q);
      }
    }
    found.push({ id, count: pixels.length });
  }
  const whole = found.filter(({ count }) => count > 2500).sort((a, b) => b.count - a.count);
  return Promise.all(
    whole.map(({ id }) => {
      const alone = Buffer.from(data);
      for (let p = 0; p < owner.length; p++) if (owner[p] !== id) alone[p * 4 + 3] = 0;
      return sharp(alone, { raw: { width, height, channels: 4 } }).png().toBuffer()
        .then((image) => sharp(image).trim().png().toBuffer());
    })
  );
}

const svg = (body) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}">${body}</svg>`);

const save = (image, layers, file) =>
  sharp(image)
    .composite(layers.map((input) => ({ input })))
    .png()
    .toFile(file);

/** One faceted nugget: outline, body, lit facet, sparkle. */
function nugget(x, y, r, c, turn = 0) {
  return `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${r / 40})">
    <path d="M-38 6 L-24 -27 L6 -37 L34 -18 L38 14 L14 35 L-20 32 Z" fill="${c.body}" stroke="${c.line}" stroke-width="5" stroke-linejoin="round"/>
    <path d="M-24 -27 L6 -37 L34 -18 L8 -8 L-14 -4 Z" fill="${c.light}"/>
    <path d="M8 -8 L34 -18 L38 14 L14 35 Z" fill="${c.dark}" opacity=".55"/>
    <path d="M-16 -20 L2 -27" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".75"/>
  </g>`;
}

const ORES = {
  coal: { body: '#34323c', light: '#5b5966', dark: '#17161c', line: '#141318' },
  copper: { body: '#c4713f', light: '#eba876', dark: '#7f3f20', line: '#5a2c18' },
  iron: { body: '#8fa0b3', light: '#cbd8e4', dark: '#54647a', line: '#3a4658' },
  gold: { body: '#e2ab35', light: '#fbe08a', dark: '#a06c14', line: '#74490f' },
};
const ORE_SPOTS = [
  [150, 300, 44, 0],
  [262, 232, 54, 40],
  [368, 318, 46, 100],
  [250, 352, 36, 200],
  [352, 214, 28, 150],
];
const GREY_ROCK = { modulate: { saturation: 0.35, brightness: 0.82 } };

// --- Tiles -----------------------------------------------------------------
for (const [name, colours] of Object.entries(ORES)) {
  const rock = await cutout('tiles/rock_1.png', { ...GREY_ROCK, bottom: 60 });
  await save(rock.image, [svg(ORE_SPOTS.map(([x, y, r, t]) => nugget(x, y, r, colours, t)).join(''))], `${TILES}/ore_${name}.png`);
}

// Much darker than the floor, so the way through shows at a glance.
await sharp(`${SRC}/tiles/rock_wall.png`)
  .resize(SIZE, SIZE)
  .modulate({ brightness: 0.5, saturation: 1.2 })
  .png()
  .toFile(`${TILES}/mine_wall.png`);

const crack = 'M250 0 L226 74 L286 138 L238 214 L300 292 L254 372 L292 440 L262 512';
const branches = 'M286 138 L372 112 L420 58 M238 214 L142 238 L74 206 M300 292 L392 322 L448 392 M254 372 L168 404 L132 472';
// Only the cracks: the rock behind them is drawn by utils/pixi/MineWalls.ts.
await sharp(
  svg(`<g fill="none" stroke-linejoin="round" stroke-linecap="round">
        <path d="${crack} ${branches}" stroke="#e6d3a6" stroke-width="30" opacity=".85"/>
        <path d="${crack}" stroke="#0d0b0a" stroke-width="17"/>
        <path d="${branches}" stroke="#0d0b0a" stroke-width="9"/></g>`)
)
  .png()
  .toFile(`${TILES}/cracked_wall.png`);

// Nine loose stones in a 3x3 sheet, for the edges of the mine walls: the garden
// stepping stones, one at a time, in cave grey.
const STONE_CELL = SIZE / 3;
const stones = [];
for (const n of [1, 2, 3, 4]) stones.push(...(await separate(`tiles/stepping_stones_${n}.png`)));
/** Average shade of each stone, 0-255: darker than the floor, a little lighter than the wall. */
const shades = [50, 58, 46, 62, 54, 48, 66, 52, 56];
await sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: CLEAR } })
  .composite(
    await Promise.all(
      shades.map(async (shade, i) => {
        const size = Math.floor(STONE_CELL) - 8;
        const { data, info } = await sharp(stones[i % stones.length])
          .resize(size, size, { fit: 'inside' })
          .ensureAlpha()
          .raw()
          .toBuffer({ resolveWithObject: true });
        let sum = 0;
        let solid = 0;
        for (let p = 0; p < data.length; p += 4) {
          if (data[p + 3] < 200) continue;
          sum += (data[p] + data[p + 1] + data[p + 2]) / 3;
          solid++;
        }
        for (let p = 0; p < data.length; p += 4) {
          const grey = (data[p] + data[p + 1] + data[p + 2]) / 3;
          const value = shade + (grey - sum / solid) * 0.6;
          // Slightly violet, like the rest of the cave.
          [1, 0.95, 1.08].forEach((c, k) => (data[p + k] = Math.max(0, Math.min(255, value * c))));
        }
        const raw = { width: info.width, height: info.height, channels: 4 };
        return {
          input: await sharp(data, { raw }).png().toBuffer(),
          left: Math.round(((i % 3) + 0.5) * STONE_CELL - info.width / 2),
          top: Math.round((Math.floor(i / 3) + 0.5) * STONE_CELL - info.height / 2),
        };
      })
    )
  )
  .png()
  .toFile(`${TILES}/wall_stones.png`);

// The lift: a cage in a frame made of the mine entrance's own timbers.
const entrance = `${SRC}/tiles/mine_entrance.png`;
const BEAM = { left: 560, top: 830, width: 1000, height: 170 };
const beam = await sharp(await sharp(entrance).extract(BEAM).toBuffer())
  .composite([
    {
      input: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${BEAM.width}" height="${BEAM.height}"><path d="M8 20 L977 7 L994 38 L970 132 L19 164 Z"/></svg>`
      ),
      blend: 'dest-in',
    },
  ])
  .png()
  .toBuffer();
const post = await sharp(beam).rotate(90, { background: CLEAR }).resize(58, 400, { fit: 'fill' }).png().toBuffer();
const lintel = await sharp(beam).resize(350, 66, { fit: 'fill' }).png().toBuffer();
const sill = await sharp(beam).resize(290, 44, { fit: 'fill' }).png().toBuffer();
const bars = [186, 222, 258, 294, 330]
  .map((x, i) => `<path d="M${x} 150 Q${x + (i % 2 ? 3 : -3)} 280 ${x} 452"/>`)
  .join('');
await sharp(
  svg(`<defs><radialGradient id="g" cx=".5" cy=".35" r=".6"><stop offset="0" stop-color="#ffd98a" stop-opacity=".9"/><stop offset="1" stop-color="#6b4526" stop-opacity="0"/></radialGradient></defs>
    <ellipse cx="256" cy="486" rx="172" ry="20" fill="#0b0810" opacity=".45"/>
    <path d="M150 118 L363 116 L366 470 L147 472 Z" fill="#17111c"/>
    <path d="M150 118 L363 116 L366 470 L147 472 Z" fill="url(#g)"/>
    <path d="M252 20 L250 122 M263 20 L265 122" stroke="#4a3a2c" stroke-width="6" stroke-linecap="round"/>
    <path d="M257 122 L257 166" stroke="#2b1c10" stroke-width="5"/>
    <path d="M240 172 L274 170 L279 214 L235 216 Z" fill="#ffe9a8" stroke="#3a2410" stroke-width="7" stroke-linejoin="round"/>
    <path d="M233 170 L257 152 L281 169 Z" fill="#6b4526" stroke="#3a2410" stroke-width="6" stroke-linejoin="round"/>
    <g stroke="#2a2530" stroke-width="11" fill="none" stroke-linecap="round">${bars}<path d="M166 262 L350 259 M166 352 L350 350"/></g>
    <g stroke="#8f8798" stroke-width="4" fill="none" stroke-linecap="round" opacity=".75" transform="translate(-2 -1)">${bars}<path d="M166 262 L350 259 M166 352 L350 350"/></g>`)
)
  .composite([
    { input: sill, left: 111, top: 444 },
    { input: post, left: 100, top: 92 },
    { input: post, left: 354, top: 92 },
    { input: lintel, left: 81, top: 72 },
    {
      input: svg(
        '<g stroke="#2a1a0c" stroke-width="6"><circle cx="257" cy="50" r="27" fill="#77706f"/><circle cx="257" cy="50" r="9" fill="#3b3438"/></g><path d="M240 38 Q250 28 264 30" stroke="#b9b1b3" stroke-width="5" fill="none" stroke-linecap="round"/>'
      ),
    },
  ])
  .png()
  .toFile(`${TILES}/mine_lift.png`);

// --- Items -----------------------------------------------------------------
const stone = await cutout('tiles/rock_1.png', GREY_ROCK);
await save(stone.image, [], `${ITEMS}/stone.png`);
for (const [name, c] of Object.entries(ORES)) {
  const lumps = [nugget(185, 330, 118, c, 10), nugget(340, 345, 104, c, 75), nugget(262, 205, 108, c, 140)];
  await save(svg(lumps.join('')), [], `${ITEMS}/${name}.png`);
}
await save((await cutout('tiles/mine_crystal.png', { modulate: { brightness: 1.12 } })).image, [], `${ITEMS}/quartz.png`);
await save((await cutout('tiles/mine_crystal.png', { tint: '#a45fd6', modulate: { brightness: 1.1, saturation: 1.3 } })).image, [], `${ITEMS}/amethyst.png`);

// A big pale crystal with purple ones growing at its foot.
const pale = await cutout('tiles/mine_crystal.png', { modulate: { brightness: 1.12 } });
const purple = async (size) =>
  sharp((await cutout('tiles/mine_crystal.png', { tint: '#a45fd6', modulate: { brightness: 1.1, saturation: 1.3 } })).image)
    .resize(size, size)
    .toBuffer();
await sharp(pale.image)
  .composite([
    { input: await purple(250), left: 0, top: 262 },
    { input: await purple(200), left: 306, top: 306 },
  ])
  .png()
  .toFile(`${ITEMS}/crystal_garden.png`);

// The pickaxe Nigel shows in his wing (npcs/nigel/nigel_left_1.png), redrawn at
// item size: crescent head, knob on top, brown crayon outline.
const HEADS = {
  pickaxe: { body: '#aaa3b5', shade: '#8288a6' },
  pickaxe_copper: { body: '#d98a55', shade: '#a85a34' },
  pickaxe_iron: { body: '#9fb6cd', shade: '#5f7898' },
};
const CRAYON = '#6f4630';
for (const [name, c] of Object.entries(HEADS)) {
  await save(
    svg(`<filter id="crayon" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="2" seed="4"/>
        <feDisplacementMap in="SourceGraphic" scale="9"/></filter>
      <g transform="rotate(32 256 256)" stroke="${CRAYON}" stroke-width="15" stroke-linejoin="round" filter="url(#crayon)">
      <circle cx="256" cy="66" r="27" fill="#8a5a3a"/>
      <path d="M232 130 L228 474 Q256 492 284 474 L280 130 Z" fill="#8f5c3a"/>
      <path d="M66 236 Q104 92 256 88 Q408 92 446 236 Q372 160 256 158 Q140 160 66 236 Z" fill="${c.body}"/>
      <path d="M92 204 Q160 136 256 136 Q352 136 420 204 Q352 154 256 152 Q160 154 92 204 Z" fill="${c.shade}" stroke="none"/>
      </g>`),
    [],
    `${ITEMS}/${name}.png`
  );
}

// --- Creatures ---------------------------------------------------------------
/** A cross little face. `open` is false on the blink frame. */
function face(x, y, s, open) {
  const eye = (dx) =>
    open
      ? `<ellipse cx="${dx}" cy="0" rx="25" ry="29" fill="#fffaf0" stroke="#2b2230" stroke-width="5"/>
         <circle cx="${dx * 0.86}" cy="5" r="13" fill="#2b2230"/><circle cx="${dx * 0.86 + 5}" cy="-1" r="4.5" fill="#fff"/>`
      : `<path d="M${dx - 23} 3 Q${dx} 17 ${dx + 23} 3" fill="none" stroke="#2b2230" stroke-width="7" stroke-linecap="round"/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})">${eye(-42)}${eye(42)}
    <path d="M-74 -46 L-18 -27 M74 -46 L18 -27" stroke="#2b2230" stroke-width="11" stroke-linecap="round"/>
    <path d="M-24 60 Q0 40 24 60" fill="none" stroke="#2b2230" stroke-width="8" stroke-linecap="round"/></g>`;
}
const feet = (l, r, fill) =>
  [l, r]
    .map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="44" ry="24" fill="${fill}" stroke="#2b2230" stroke-width="6"/>`)
    .join('');

const CREATURES = {
  grumblestone: { file: 'tiles/rock_1.png', opts: { ...GREY_ROCK, height: 400 }, face: [262, 318, 0.95], feet: '#6d6872', feetY: 478 },
  shardling: { file: 'tiles/mine_crystal.png', opts: { tint: '#7fc4d8', modulate: { brightness: 1.15 } }, face: [262, 372, 0.92], feet: '#7e95a0', feetY: 478 },
  toadgrump: { file: 'tiles/mushrooms.png', opts: {}, face: [205, 262, 0.95], feet: '#e8d9bd', feetY: 446 },
};
for (const [name, c] of Object.entries(CREATURES)) {
  const { image } = await cutout(c.file, { ...c.opts, bottom: 34 });
  // walk1 and walk2 lift one foot each; the body leans the same way.
  const frames = { idle: [true, 0, 0], blink: [false, 0, 0], walk1: [true, -16, 0], walk2: [true, 0, -16] };
  for (const [frame, [open, liftL, liftR]] of Object.entries(frames)) {
    const feetArt = svg(feet([190, c.feetY + liftL], [318, c.feetY + liftR], c.feet));
    const lean = (liftL - liftR) / 5;
    const body = await sharp(image)
      .composite([{ input: svg(face(...c.face, open)) }])
      .png()
      .toBuffer();
    const leaned = await sharp(body).rotate(lean, { background: CLEAR }).resize(SIZE, SIZE, { fit: 'inside' }).toBuffer();
    await sharp(leaned).composite([{ input: feetArt }]).png().toFile(`${NPCS}/${name}_${frame}.png`);
  }
}
console.log('Mine placeholder art written');
