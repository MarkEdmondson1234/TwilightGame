#!/usr/bin/env node
/**
 * Two children take turns on one tablet, in a real browser, against the real
 * sign-in service. For people and agents: prints PASS/FAIL, exits 1 on a failure.
 *
 *   GAME_URL=http://localhost:4000/TwilightGame/ \
 *   CHILD_1=username:password CHILD_2=username:password \
 *   node scripts/account-check.mjs [--shots <dir>]
 *
 * Both logins must be new (never signed in), and the game must be running with
 * VITE_SUNHOLO_AUTH_URL and the *test* Firebase project (twilightgame-dev).
 * Add ADMIN=email:password (a login whose `authLinks` record has `admin: true`)
 * and INVITE_TO=<address> to check inviting a grown-up as well.
 * Make the logins on the sign-in service's "My group" page or with `sunholo-auth`.
 */
import puppeteer from 'puppeteer';
import { LAUNCH_ARGS } from './lib/perfHarness.mjs';

const GAME = process.env.GAME_URL || 'http://localhost:4000/TwilightGame/';
const children = [process.env.CHILD_1, process.env.CHILD_2].map((login) => {
  if (!login?.includes(':')) {
    console.error('CHILD_1 and CHILD_2 are required, as username:password');
    process.exit(2);
  }
  const at = login.indexOf(':');
  return { username: login.slice(0, at), password: login.slice(at + 1) };
});
const shotsAt = process.argv.indexOf('--shots');
const shots = shotsAt > 0 ? process.argv[shotsAt + 1] : null;

let failed = false;
const check = (name, ok, detail = '') => {
  console.log(ok ? 'PASS' : 'FAIL', name, ok ? '' : detail);
  failed ||= !ok;
};

const browser = await puppeteer.launch({ headless: 'new', args: LAUNCH_ARGS });
const page = await browser.newPage();
// Small, because drawing without a graphics card starves everything else: on a busy
// computer a cloud save took 5-15 s at tablet size and 1-5 s in a tiny window.
await page.setViewport({ width: 640, height: 480, hasTouch: true });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
if (process.argv.includes('--verbose')) {
  page.on('console', (line) => /Sync|Auth/.test(line.text()) && console.log('   ', line.text()));
  page.on('framenavigated', (frame) => console.log('   ->', frame.url().split(/[?#]/)[0]));
}

const text = () => page.evaluate(() => document.body.innerText);
const sees = (wanted, timeout = 20_000) =>
  page
    .waitForFunction((want) => document.body?.innerText.includes(want), { timeout }, wanted)
    .then(
      () => true,
      () => false
    );
/** By words on the button, as a player would; clicked in the page, as overlays may be fading. */
async function press(label) {
  await page.waitForFunction(
    (want) => {
      const button = [...document.querySelectorAll('button')].find(
        (each) => each.textContent.trim().startsWith(want) && !each.disabled
      );
      button?.click();
      return !!button;
    },
    { timeout: 20_000 },
    label
  );
}
/** Best effort: the page may be reloading. */
const shot = (name) => shots && page.screenshot({ path: `${shots}/${name}.png` }).catch(() => {});
const stored = (key) => page.evaluate((name) => localStorage.getItem(name), key);

/** The account the save on this device is tagged with, once the sign-in check is done. */
async function ownerOtherThan(uid) {
  const owner = await page
    .waitForFunction(
      (previous) => {
        const tag = localStorage.getItem('twilight_last_save_owner');
        return tag && !tag.startsWith('local') && tag !== previous ? tag : false;
      },
      { timeout: 20_000 },
      uid
    )
    .then(
      (handle) => handle.jsonValue(),
      () => null
    );
  // The game may reload itself onto that account's save; let it.
  await new Promise((done) => setTimeout(done, 1500));
  return owner;
}

/** What the databases themselves say to a shared write from whoever is signed in. */
const sharedWrites = () =>
  page.evaluate(async (base) => {
    const { authService } = await import(/* @vite-ignore */ `${base}firebase/authService.ts`);
    const { getFirebaseApp } = await import(/* @vite-ignore */ `${base}firebase/config.ts`);
    const user = authService.getUser();
    const token = await user.getIdToken();
    const { projectId } = getFirebaseApp().options;
    const store = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/shared/world/placedItems`;
    const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
    const text = (stringValue) => ({ stringValue });
    const at = { mapValue: { fields: { x: { integerValue: 1 }, y: { integerValue: 1 } } } };
    const fields = {
      id: text('check'),
      itemId: text('check'),
      mapId: text('account_check'),
      image: text(''),
      position: at,
    };
    const read = await fetch(`${store}?pageSize=1`, { headers });
    const item = await fetch(`${store}/account-check`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ fields }),
    });
    if (item.ok) await fetch(`${store}/account-check`, { method: 'DELETE', headers });
    const live = `https://${projectId}-default-rtdb.europe-west1.firebasedatabase.app/npcSpeech/account_check/check.json?auth=${token}`;
    const speech = { m: 'Hello', t: { '.sv': 'timestamp' }, u: user.uid };
    const said = await fetch(live, { method: 'PUT', body: JSON.stringify(speech) });
    if (said.ok) await fetch(live, { method: 'DELETE' });
    return { read: read.status, item: item.status, said: said.status };
  }, new URL(GAME).pathname);

async function openAccount() {
  // Navigating while the game is reloading itself leaves Puppeteer waiting for ever.
  if (page.url() !== 'about:blank') {
    await page.waitForFunction(() => document.readyState === 'complete', { timeout: 20_000 });
  }
  await page.goto(GAME, { waitUntil: 'domcontentloaded' });
  await press('Account / Multiplayer');
}

async function signIn({ username, password }, name) {
  await press('Sign in');
  await page.waitForSelector('input[type=password]', { timeout: 20_000 });
  const asked = !page.url().startsWith(GAME);
  await shot(`${name}-service`);
  await page.type('input[name=email]', username);
  await page.type('input[type=password]', password);
  await Promise.all([page.waitForNavigation({ timeout: 20_000 }), page.keyboard.press('Enter')]);
  await page.waitForFunction((game) => location.href.startsWith(game), { timeout: 20_000 }, GAME);
  return asked;
}

try {
  await openAccount();
  await press('Play as Guest');
  const guestUid = await ownerOtherThan(null);
  check('a guest can start playing', guestUid);
  const guest = await sharedWrites();
  check('a guest can look at the shared world', guest.read === 200, guest.read);
  check(
    'a guest cannot add to it',
    guest.item === 403 && guest.said === 401,
    JSON.stringify(guest)
  );
  check('asked for a username and password', await signIn(children[0], 'first'));
  check('first child is signed in', await sees('● Signed in'), (await text()).slice(0, 300));
  await shot('first-signed-in');
  check('the ticket is gone from the address', !page.url().includes('ticket'));
  const firstUid = await ownerOtherThan(null);
  check('first child keeps the game they started as a guest', firstUid && firstUid === guestUid);
  const child = await sharedWrites();
  check('a child can add to it', child.item === 200 && child.said === 200, JSON.stringify(child));
  check('no grown-up tools for a child', !(await text()).includes('Invite a parent'));

  // Give the first child a game of their own on this tablet, and let it reach the cloud.
  await page.evaluate(
    async (base) => {
      const { gameState } = await import(/* @vite-ignore */ `${base}GameState.ts`);
      gameState.selectCharacter({
        characterId: 'character1',
        name: 'Firstborn',
        skin: 'medium',
        hairStyle: 'short',
        hairColor: 'brown',
        eyeColor: 'brown',
        clothesStyle: 'shirt',
        clothesColor: 'blue',
        shoesStyle: 'boots',
        shoesColor: 'brown',
        glasses: 'none',
        weapon: 'sword',
      });
      gameState.flushSave();
    },
    GAME.replace(/^https?:\/\/[^/]+/, '')
  );
  await openAccount();
  await press('☁️ Save to Cloud Now');
  check(
    'first child’s game reaches the cloud',
    await sees('✓ Saved to cloud', 45_000),
    (await text()).slice(0, 600)
  );
  await press('Sign Out');
  check('first child signs out', await sees('○ Not signed in'));

  check('second child is asked who they are', await signIn(children[1], 'second'));
  // A new login on a used tablet starts a new game, which reloads the page.
  check('the tablet’s save now belongs to the second child', await ownerOtherThan(firstUid));
  await openAccount();
  await new Promise((done) => setTimeout(done, 3000));
  const save = (await stored('twilight_game_state')) ?? '';
  check(
    'second child does not get the first one’s game',
    !save.includes('Firstborn'),
    save.slice(0, 200)
  );
  check('second child is still signed in after a reload', await sees('● Signed in'));
  await press('Sign Out');
  await sees('○ Not signed in');
  await signIn(children[0], 'first-again');
  check(
    'first child gets their own game back',
    await page
      .waitForFunction(() => localStorage.getItem('twilight_game_state')?.includes('Firstborn'), {
        timeout: 20_000,
      })
      .then(
        () => true,
        () => false
      )
  );
  await new Promise((done) => setTimeout(done, 1500));
  await shot('first-again');

  if (process.env.ADMIN && process.env.INVITE_TO) {
    const at = process.env.ADMIN.indexOf(':');
    const admin = {
      username: process.env.ADMIN.slice(0, at),
      password: process.env.ADMIN.slice(at + 1),
    };
    await openAccount();
    await press('Sign Out');
    await sees('○ Not signed in');
    await signIn(admin, 'admin');
    await ownerOtherThan(firstUid);
    await openAccount();
    check('an admin is offered invites', await sees('Invite a parent or teacher'));
    check('and a way to children’s logins', await sees('Look after your children’s logins'));
    await page.evaluate(() => {
      document.querySelector('details').open = true;
    });
    const [name, email, group] = await page.$$('details input');
    await name.type('Test Grown-up');
    await email.type(process.env.INVITE_TO);
    await group.type('Smoke test');
    await press('Send invite');
    check('the invite is sent', await sees(`Invite sent to ${process.env.INVITE_TO}`));
    check('and listed as waiting', await sees(`(${process.env.INVITE_TO}): waiting`));
    await shot('invite');
  }
  check('no errors in the page', !errors.length, errors.slice(0, 3).join(' | '));
} catch (error) {
  await shot('failed');
  check('the check ran to the end', false, `${error.message} at ${page.url().split('#')[0]}`);
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
