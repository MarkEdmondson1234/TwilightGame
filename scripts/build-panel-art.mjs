/**
 * Cut the hand-drawn conversation box and bookshelf into pieces that menus can
 * be built from at any size: a border whose corners never stretch, the wooden
 * name sign, the arrow, and a shelf that repeats without a join.
 *
 * The box used to be one picture stretched to fit the screen, with the words
 * placed over it by percentages, so nothing lined up except at one size.
 * (The six dialog_0N.png drawings differ only in where the arrow is.)
 * Re-run after redrawing dialogue/dialog_01.png or ui/bookshelf_base.png:
 *   node scripts/build-panel-art.mjs && npm run optimize-assets
 */
import sharp from 'sharp';

const art = (path) => new URL(`../public/assets/${path}`, import.meta.url).pathname;
const png = (raw, info) =>
  sharp(raw, { raw: { width: info.width, height: info.height, channels: 4 } });

// Where things are in the 1000x1000 drawing
const BOX = { left: 54, top: 516, width: 894, height: 284 };
const SIGN = { left: 136, top: 502, width: 238, height: 78 };
const ARROW = { left: 848, top: 710, width: 46, height: 50 };
const PLAIN = { x: 500, y: 650 };

const { data, info } = await sharp(art('dialogue/dialog_01.png'))
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
const at = (x, y) => (y * info.width + x) * 4;
for (const [name, area] of Object.entries({ sign: SIGN, arrow: ARROW })) {
  const piece = Buffer.from(data);
  const paper = [...data.subarray(at(PLAIN.x, PLAIN.y), at(PLAIN.x, PLAIN.y) + 4)];
  for (let i = 0; i < piece.length; i += 4) {
    // Keep only the drawing itself, not the box behind it or the chalk line
    const chalk = name === 'sign' && Math.min(piece[i], piece[i + 1], piece[i + 2]) > 215;
    if (piece[i + 3] <= paper[3] + 6 || chalk) piece[i + 3] = 0;
  }
  await png(piece, info)
    .extract(area)
    .png()
    .toFile(art(`ui/panel_${name}.png`));
}
// Take the sign off the top edge by carrying on the chalk line beside it
// (which slopes, so the shift shrinks from 5px to 2px along the way)
for (let y = 495; y < 590; y++) {
  for (let x = SIGN.left - 4; x < SIGN.left + SIGN.width + 4; x++) {
    const along = (x - SIGN.left) / SIGN.width;
    const from = at(x + 246, y + Math.round(5 - 3 * along));
    data.copy(data, at(x, y), from, from + 4);
  }
}
// Take the arrow out of the corner
const plain = Buffer.from(data.subarray(at(PLAIN.x, PLAIN.y), at(PLAIN.x, PLAIN.y) + 4));
for (let y = ARROW.top; y < ARROW.top + ARROW.height; y++) {
  for (let x = ARROW.left; x < ARROW.left + ARROW.width; x++) plain.copy(data, at(x, y));
}
await png(data, info).extract(BOX).png().toFile(art('ui/panel_frame.png'));

// One shelf's worth of wall: space for the goods, then the plank from the top of
// the bookshelf, followed by itself mirrored so that it repeats without a join
const plank = await sharp(art('ui/bookshelf_base.png'))
  .extract({ left: 4, top: 1, width: 366, height: 48 })
  .png()
  .toBuffer();
await sharp({ create: { width: 732, height: 227, channels: 4, background: '#0000' } })
  .composite([
    { input: plank, left: 0, top: 179 },
    { input: await sharp(plank).flop().toBuffer(), left: 366, top: 179 },
  ])
  .png()
  .toFile(art('ui/panel_shelf.png'));
