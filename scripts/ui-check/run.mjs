#!/usr/bin/env node
/**
 * Does anything stick out, overlap or get cut off in the shop and conversation
 * screens? jsdom has no layout, so the ordinary tests cannot tell. This opens
 * each scene of gallery.tsx in a real browser at each screen size and measures.
 *
 *   node scripts/ui-check/run.mjs [--only chat] [--shots <folder>] [--url <dev server>]
 *
 * Starts its own dev server unless given one. Takes about half a minute.
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import puppeteer from 'puppeteer';

const arg = (name) => {
  const at = process.argv.indexOf(`--${name}`);
  return at < 0 ? undefined : process.argv[at + 1];
};
const SIZES = [
  { name: 'laptop', width: 1280, height: 720 },
  { name: 'desktop', width: 1920, height: 1080 },
  { name: 'narrow-window', width: 700, height: 600 },
  { name: 'ipad', width: 1024, height: 768, touch: true },
  { name: 'ipad-upright', width: 768, height: 1024, touch: true },
  { name: 'phone', width: 390, height: 780, touch: true },
  { name: 'phone-sideways', width: 844, height: 390, touch: true },
  { name: 'small-phone-sideways', width: 568, height: 260, touch: true },
];
const SCENES = [
  'chat-short',
  'chat-long',
  'chat-ai',
  'chat-ai-typing',
  'shop-general',
  'shop-general+trade',
  'shop-mushra',
  'shop-shella',
  'shop-nigel',
  'shop-bernards',
  'shop-magic',
  'report-problem',
  // No server to send to in the gallery, so this shows the "did not send" message
  'report-problem+send',
].filter((scene) => scene.includes(arg('only') ?? ''));

/** Runs in the page. Returns a sentence for each thing that is wrong. */
function measure() {
  const problems = [];
  const TOLERANCE = 1.5;
  const dialogs = [...document.querySelectorAll('[role="dialog"]')];
  const top = dialogs.at(-1);
  if (!top) return ['nothing opened'];
  const label = (el) =>
    `"${(el.getAttribute('aria-label') || el.textContent || el.placeholder || el.tagName).trim().slice(0, 40)}"`;
  const visible = (el) => {
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== 'hidden';
  };
  const scroller = (el) => {
    for (let up = el.parentElement; up && top.contains(up); up = up.parentElement) {
      const { overflowY, overflowX } = getComputedStyle(up);
      if (/auto|scroll/.test(overflowY + overflowX)) return up;
    }
    return null;
  };
  const outside = (inner, outer) =>
    Math.max(
      outer.left - inner.left,
      outer.top - inner.top,
      inner.right - outer.right,
      inner.bottom - outer.bottom
    );
  const screen = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  const frame = (top.querySelector('[data-dialogue-panel]') ?? top).getBoundingClientRect();

  if (document.documentElement.scrollWidth > innerWidth) problems.push('page scrolls sideways');

  const controls = [...top.querySelectorAll('button, input, textarea')].filter(visible);
  for (const el of controls) {
    const box = el.getBoundingClientRect();
    const scroll = scroller(el);
    if (!scroll) {
      const over = Math.max(outside(box, screen), outside(box, frame));
      if (over > TOLERANCE) problems.push(`${label(el)} sticks out by ${Math.round(over)}px`);
    }
    // Cut off by something that does not scroll
    for (let up = el.parentElement; up && up !== top.parentElement; up = up.parentElement) {
      if (up === scroll) break;
      const style = getComputedStyle(up);
      if (!/hidden|clip/.test(style.overflowY + style.overflowX)) continue;
      const over = outside(box, up.getBoundingClientRect());
      if (over > TOLERANCE) problems.push(`${label(el)} is cut off by ${Math.round(over)}px`);
    }
    if (el.scrollWidth > el.clientWidth + 2) problems.push(`words spill out of ${label(el)}`);
  }
  for (const [i, a] of controls.entries()) {
    for (const b of controls.slice(i + 1)) {
      if (a.contains(b) || b.contains(a) || scroller(a) !== scroller(b)) continue;
      const p = a.getBoundingClientRect();
      const q = b.getBoundingClientRect();
      const x = Math.min(p.right, q.right) - Math.max(p.left, q.left);
      const y = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
      if (x > 2 && y > 2) problems.push(`${label(a)} overlaps ${label(b)}`);
    }
  }

  // Anything that scrolls must show a useful amount at once
  for (const el of top.querySelectorAll('*')) {
    if (!visible(el) || !/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
    const hidden = el.scrollHeight - el.clientHeight;
    if (hidden > 2 && el.clientHeight < 64) {
      problems.push(`a ${Math.round(el.clientHeight)}px slot has ${hidden}px more to scroll`);
    }
    if (el.scrollWidth > el.clientWidth + 2 && !el.matches('[data-scroll-x]')) {
      problems.push('a list scrolls sideways');
    }
  }
  const words = top.querySelector('[data-dialogue-history]');
  if (words) {
    const share = words.getBoundingClientRect();
    const seen = Math.min(share.bottom, innerHeight, frame.bottom) - Math.max(share.top, 0);
    if (seen < 64) problems.push(`only ${Math.round(seen)}px left for the words`);
  }
  const replies = [...top.querySelectorAll('[data-dialogue-choices] button')];
  const inView = (el) => {
    const box = el.getBoundingClientRect();
    for (let up = el.parentElement; up && top.contains(up); up = up.parentElement) {
      const clips = getComputedStyle(up).overflowY !== 'visible';
      if (clips && outside(box, up.getBoundingClientRect()) > TOLERANCE) return false;
    }
    return outside(box, screen) <= TOLERANCE;
  };
  if (replies.length && !inView(replies[0])) problems.push('no reply can be seen');
  // Artwork has to keep its shape: a name sign is wider than it is tall
  for (const art of top.querySelectorAll('svg[preserveAspectRatio="none"]')) {
    const { width, height } = art.getBoundingClientRect();
    const [, , w, h] = art.getAttribute('viewBox').split(' ').map(Number);
    const stretch = Math.max(width / height / (w / h), w / h / (width / height));
    if (stretch > 1.3) problems.push(`a drawing is stretched ${stretch.toFixed(1)} times`);
  }
  const plate = top.querySelector('[data-nameplate]');
  if (plate) {
    const words = document.createRange();
    words.selectNodeContents(plate);
    const over = outside(words.getBoundingClientRect(), plate.getBoundingClientRect());
    if (over > 0) problems.push(`the name spills ${Math.round(over)}px off its sign`);
  }
  const history = words?.querySelector('.overflow-y-auto');
  if (plate && history) {
    const over = plate.getBoundingClientRect().bottom - history.getBoundingClientRect().top;
    if (over > TOLERANCE) problems.push(`the name covers ${Math.round(over)}px of the words`);
  }
  return [...new Set(problems)];
}

let server;
let url = arg('url');
if (!url) {
  const port = 4300 + Math.floor(Math.random() * 90);
  url = `http://localhost:${port}`;
  server = spawn('npx', ['vite', '--port', String(port), '--strictPort'], {
    cwd: resolve(import.meta.dirname, '../..'),
    env: { ...process.env, VITE_SENTRY_DSN: '', VITE_FIREBASE_DATABASE_URL: '' },
    stdio: 'ignore',
    detached: true,
  });
}
const stop = () => {
  if (server) process.kill(-server.pid);
};

let failed = 0;
try {
  for (let tries = 0; ; tries++) {
    if (
      await fetch(`${url}/TwilightGame/`).then(
        (r) => r.ok,
        () => false
      )
    )
      break;
    if (tries > 60) throw new Error(`No dev server at ${url}`);
    await new Promise((done) => setTimeout(done, 500));
  }
  const shots = arg('shots');
  if (shots) mkdirSync(shots, { recursive: true });
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const check = async (page, scene, size) => {
    const [id, action] = scene.split('+');
    const missing = new Set();
    const note = (response) => {
      const type = response.headers()['content-type'] ?? '';
      // The dev server answers a missing file with the game's own page
      if (
        /\.(png|webp|jpe?g)$/.test(response.url()) &&
        response.status() !== 304 &&
        !type.startsWith('image/')
      ) {
        missing.add(`missing picture ${response.url().split('/').pop()}`);
      }
    };
    page.on('response', note);
    await page.goto(`${url}/TwilightGame/scripts/ui-check/index.html?scene=${id}`);
    await page.waitForSelector('[role="dialog"]', { timeout: 30_000 });
    // Skip the typewriter, as an impatient player would
    await page.evaluate(() => document.querySelector('.ai-dialogue-content')?.click());
    if (action === 'trade') {
      await page.evaluate(() =>
        document.querySelector('.shop-shelves button:not(:disabled)').click()
      );
      await page.waitForSelector('[aria-label="Confirm trade"]');
    }
    if (action === 'send') {
      await page.type('#report-problem-text', 'I fell through the floor by the well.');
      await page.click('.report-problem-send');
      await page.waitForSelector('[role="alert"]');
    }
    await page.waitForNetworkIdle({ idleTime: 150, timeout: 5000 }).catch(() => {});
    await new Promise((done) => setTimeout(done, 350)); // Buttons fade in
    if (shots) await page.screenshot({ path: join(shots, `${scene}.${size.name}.png`) });
    page.off('response', note);
    return [...missing, ...(await page.evaluate(measure))];
  };
  // One page first, so the dev server compiles everything once
  const warm = await browser.newPage();
  await check(warm, SCENES[0], SIZES[0]);
  await warm.close();
  const results = await Promise.all(
    SIZES.map(async (size) => {
      const context = await browser.createBrowserContext();
      const page = await context.newPage();
      await page.setViewport({ ...size, hasTouch: !!size.touch, isMobile: !!size.touch });
      const lines = [];
      for (const scene of SCENES) {
        for (const problem of await check(page, scene, size)) {
          lines.push(`${size.name.padEnd(21)} ${scene.padEnd(19)} ${problem}`);
        }
      }
      return lines;
    })
  );
  const lines = results.flat();
  failed = lines.length;
  console.log(lines.join('\n'));
  console.log(
    `${failed ? `${failed} problems` : 'No problems'} in ${SCENES.length} screens at ${SIZES.length} sizes.`
  );
  await browser.close();
} finally {
  stop();
}
process.exit(failed ? 1 : 0);
