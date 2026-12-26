/**
 * Shared harness for the headless performance scripts.
 *
 * Boots the game the way a player does (saved character, Play, skip the
 * season cutscene, wait for textures), teleports between maps through the
 * game's own transition path, pins the in-game clock and weather so runs are
 * comparable, and reads the in-page performance monitor.
 *
 * Used by scripts/perf-test.js (ad-hoc measurement, device profiles) and
 * scripts/perf-ci.mjs (the CI gate). Keep the two on this one boot recipe:
 * the harness "teleporting" by calling mapManager.loadMap() directly once
 * meant every bear_cave number CI reported was a village measurement.
 */

import puppeteer from 'puppeteer';

/** Chrome flags for a headless run that can draw the WebGL world (SwiftShader). */
export const LAUNCH_ARGS = [
  '--enable-precise-memory-info', // Enable detailed memory metrics
  '--disable-gpu-vsync', // Disable vsync for consistent measurements
  '--disable-frame-rate-limit', // Remove frame rate cap
  '--enable-webgl', // Enable WebGL for PixiJS
  '--use-gl=angle', // Use ANGLE for WebGL (works better with PixiJS)
  '--use-angle=swiftshader', // Software rendering backend for ANGLE
  '--no-sandbox', // Required for some CI environments
  '--disable-dev-shm-usage', // Fixes memory issues in Docker/CI
];

/**
 * Launch Chrome for a measurement run.
 *
 * CDP round-trips queue behind real frames, and on a slow CI runner those
 * frames take seconds — an end-of-test screenshot can then exceed Puppeteer's
 * default 180s protocolTimeout and kill the whole run before results are
 * written (seen 2026-09-04 on main). 10 min bounds a genuinely stuck call
 * while absorbing that; the workflow's timeout-minutes is the outer bound.
 */
export function launchBrowser({ headed = false } = {}) {
  return puppeteer.launch({
    headless: headed ? false : 'new',
    protocolTimeout: 600_000,
    args: LAUNCH_ARGS,
  });
}

// ANSI colour codes for terminal output
const colours = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
  dim: '\x1b[2m',
};

export function log(message, colour = 'reset') {
  console.log(`${colours[colour]}${message}${colours.reset}`);
}


/**
 * Ask the GPU what it actually is.
 *
 * `gl.RENDERER` is masked to "WebKit WebGL" for fingerprinting reasons, so it
 * tells you nothing; WEBGL_debug_renderer_info gives the real string. This
 * matters because every fps number this script produces is only meaningful on
 * hardware. On SwiftShader (CI) the frame time is the software rasteriser's,
 * not the game's, and reporting it as a grade invents a finding.
 *
 * Detecting it here rather than keying off `GITHUB_ACTIONS` means the gate
 * re-arms itself automatically the day these tests move to a GPU runner.
 */
export const SOFTWARE_RENDERER_MARKERS = ['swiftshader', 'llvmpipe', 'software', 'lavapipe', 'mesa offscreen'];

export async function detectRenderer(page) {
  const info = await page.evaluate(() => {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (!gl) return { available: false, name: 'none' };
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return {
        available: true,
        name: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
        vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : '',
      };
    } catch (e) {
      return { available: false, name: 'error', error: e.message };
    }
  });

  const name = String(info.name || 'unknown');
  const software = SOFTWARE_RENDERER_MARKERS.some((m) => name.toLowerCase().includes(m));

  return { ...info, name, software };
}

export async function waitForGame(page) {
  log('Waiting for game to initialise...', 'dim');

  // First wait for the page to fully load
  try {
    await page.waitForFunction(
      () => document.readyState === 'complete',
      { timeout: 10000 }
    );
    log('  Page loaded', 'dim');
  } catch (e) {
    log('  Page load timeout, continuing...', 'yellow');
  }

  // Wait a bit for React to hydrate
  await new Promise(r => setTimeout(r, 2000));

  // Get past the title screen — see dismissTitleScreen for why this matters.
  // First, and on its own: the character creation step presses any button with
  // "play" in it, which on the title screen is "Account / Multiplayer".
  if (!(await dismissTitleScreen(page))) await skipCharacterCreation(page);

  // Check what elements are on the page
  const pageInfo = await page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    const divs = document.querySelectorAll('div').length;
    const hasPerf = typeof window.__PERF_MONITOR__ !== 'undefined';
    const hasMapManager = typeof window.mapManager !== 'undefined';
    return {
      hasCanvas: !!canvas,
      divCount: divs,
      hasPerfMonitor: hasPerf,
      hasMapManager: hasMapManager,
    };
  });

  // Always log in headless mode since we can't see the browser
  log(`  Canvas: ${pageInfo.hasCanvas}, Divs: ${pageInfo.divCount}, PerfMonitor: ${pageInfo.hasPerfMonitor}, MapManager: ${pageInfo.hasMapManager}`, 'dim');

  // Wait for the canvas OR a substantial DOM OR the mapManager to be ready
  // The mapManager being ready indicates the game has fully initialized
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector('canvas');
      const divs = document.querySelectorAll('div').length;
      const hasMapManager = typeof window.mapManager !== 'undefined';
      const hasPerfMonitor = typeof window.__PERF_MONITOR__ !== 'undefined';
      // Game is ready if: canvas exists, OR lots of divs, OR mapManager is ready
      return canvas || divs > 50 || (hasMapManager && hasPerfMonitor);
    },
    { timeout: 30000 }
  );
  log('  Game container found', 'dim');

  // Wait for performance monitor to be available (should already be true but double-check)
  await page.waitForFunction(
    () => typeof window.__PERF_MONITOR__ !== 'undefined',
    { timeout: 5000 }
  );
  log('  Performance monitor ready', 'dim');

  // Wait for all textures to finish loading
  await waitForTexturesLoaded(page);

  // Wait a bit for the game loop to start
  await new Promise(r => setTimeout(r, 1000));

  log('Game initialised!', 'green');
}

export async function waitForTexturesLoaded(page, timeoutMs = 30000) {
  log('  Waiting for textures to load...', 'dim');
  const startTime = Date.now();
  let lastLoadedCount = 0;
  let stableCount = 0;
  const MIN_TEXTURES = 10; // Lowered - some textures should load quickly if WebGL works

  // First, check if WebGL/PixiJS is available
  const webglStatus = await page.evaluate(() => {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      return {
        webglAvailable: !!gl,
        renderer: gl ? gl.getParameter(gl.RENDERER) : 'none',
      };
    } catch (e) {
      return { webglAvailable: false, error: e.message };
    }
  });

  log(`  WebGL: ${webglStatus.webglAvailable ? 'available' : 'NOT available'} (${webglStatus.renderer || 'unknown'})`, 'dim');

  // If WebGL isn't available, skip texture check with a warning (don't fail)
  if (!webglStatus.webglAvailable) {
    log(`  ⚠ WebGL not available in headless Chrome - skipping texture check`, 'yellow');
    log(`    Performance metrics will be collected but may not reflect WebGL rendering`, 'yellow');
    return;
  }

  // Poll for textures to finish loading (with shorter timeout since we know WebGL works)
  while (Date.now() - startTime < timeoutMs) {
    const stats = await page.evaluate(() => {
      if (typeof window.textureManager !== 'undefined' && window.textureManager.getStats) {
        return window.textureManager.getStats();
      }
      return { loaded: 0, loading: 0 };
    });

    const elapsed = Math.round((Date.now() - startTime) / 1000);

    // Check if loading is complete (no pending AND count is stable AND count >= MIN_TEXTURES)
    if (stats.loading === 0 && stats.loaded >= MIN_TEXTURES) {
      if (stats.loaded === lastLoadedCount) {
        stableCount++;
        if (stableCount >= 3) { // Stable for 1.5 seconds (3 x 500ms checks)
          log(`  ✓ All textures loaded (${stats.loaded} textures) in ${elapsed}s`, 'dim');
          return;
        }
      } else {
        stableCount = 0;
      }
      lastLoadedCount = stats.loaded;
    } else if (stats.loading > 0) {
      // Actively loading
      stableCount = 0;
      lastLoadedCount = stats.loaded;
      // Log progress every 2 seconds
      if (elapsed > 0 && elapsed % 2 === 0) {
        log(`    Loading: ${stats.loading} pending, ${stats.loaded} loaded... (${elapsed}s)`, 'dim');
      }
    } else if (stats.loaded > 0 && stats.loaded < MIN_TEXTURES) {
      // Some textures loaded but not enough yet - more may be coming
      stableCount = 0;
      lastLoadedCount = stats.loaded;
      if (elapsed > 0 && elapsed % 3 === 0) {
        log(`    Partial: ${stats.loaded}/${MIN_TEXTURES} textures (${elapsed}s)`, 'dim');
      }
    } else if (stats.loaded === 0) {
      // Still waiting for texture loading to start (React useEffect hasn't run yet)
      stableCount = 0;
      if (elapsed > 0 && elapsed % 5 === 0) {
        log(`    Waiting for React to initialise textures... (${elapsed}s)`, 'dim');
      }
    }

    await new Promise(r => setTimeout(r, 500));
  }

  // Timeout - check final stats
  const finalStats = await page.evaluate(() => {
    if (typeof window.textureManager !== 'undefined') {
      return window.textureManager.getStats();
    }
    return { loaded: 0, loading: 0 };
  });

  if (finalStats.loading > 0) {
    log(`  ⚠ Texture loading timeout (${finalStats.loading} still pending, ${finalStats.loaded} loaded)`, 'yellow');
  } else if (finalStats.loaded === 0) {
    // Don't fail hard - just warn. PixiJS may have failed to initialize in headless Chrome.
    log(`  ⚠ No textures loaded after ${timeoutMs / 1000}s - PixiJS may not be working in headless mode`, 'yellow');
    log(`    This is expected in some CI environments. Performance metrics will still be collected.`, 'dim');
  } else if (finalStats.loaded < MIN_TEXTURES) {
    log(`  ⚠ Only ${finalStats.loaded} textures loaded (expected ${MIN_TEXTURES}+)`, 'yellow');
  } else {
    log(`  ✓ Textures loaded (${finalStats.loaded} total)`, 'dim');
  }
}

export async function skipCharacterCreation(page) {
  log('  Checking for character creation screen...', 'dim');

  // Try multiple times to find and click start button
  let attempts = 0;
  const maxAttempts = 5;

  while (attempts < maxAttempts) {
    const clicked = await page.evaluate(() => {
      // Look for buttons with common start game text
      const buttons = Array.from(document.querySelectorAll('button'));
      const startButton = buttons.find(
        (btn) =>
          btn.textContent?.toLowerCase().includes('start') ||
          btn.textContent?.toLowerCase().includes('play') ||
          btn.textContent?.toLowerCase().includes('begin') ||
          btn.textContent?.toLowerCase().includes('confirm')
      );

      if (startButton) {
        startButton.click();
        return true;
      }
      return false;
    });

    if (clicked) {
      log('  Clicked start button', 'dim');
      await new Promise((r) => setTimeout(r, 1500));

      // Verify we're in the game by checking for game elements
      const inGame = await verifyInGame(page);
      if (inGame) {
        log('  Verified: Now in game world', 'dim');
        return;
      }
    }

    attempts++;
    await new Promise((r) => setTimeout(r, 500));
  }

  // Check if we're already in game
  const inGame = await verifyInGame(page);
  if (inGame) {
    log('  Already in game world', 'dim');
  } else {
    log('  Warning: Could not verify game state', 'yellow');
  }
}

/**
 * Click through the title screen, and skip the season cutscene if Play starts one.
 *
 * These tests used to ignore the splash entirely and still measure the game,
 * but only because the splash's z-index class was never generated by Tailwind,
 * leaving it stacked below the canvas where it cost nothing. With that fixed it
 * is a full-screen background image composited over every frame, plus an
 * animate-pulse button — worth roughly 15 fps of the ~21 fps this software
 * renderer manages, i.e. the numbers stopped describing the game at all.
 *
 * Measuring what the player actually sees means starting where they start:
 * press Play, skip the cutscene, then measure.
 */
export async function dismissTitleScreen(page) {
  try {
    await page.waitForFunction(
      () => {
        // "Play" for a new game, "Continue" and a line about the save otherwise.
        const enter = Array.from(document.querySelectorAll('button')).find((b) =>
          /^(Play$|Continue)/.test(b.textContent?.trim() ?? '')
        );
        enter?.click();
        return !!enter;
      },
      { timeout: 30000, polling: 250 }
    );
  } catch {
    log('  No title screen present', 'dim');
    return false;
  }
  log('  Title screen dismissed', 'dim');

  // Entering starts the season cutscene when the season has turned, and it covers
  // the world until it ends. Skip it the way a player does, pressing again if the
  // first press came before a slow runner had drawn it.
  await new Promise((r) => setTimeout(r, 1000));
  const deadline = Date.now() + 60000;
  while (await page.evaluate(() => !!window.cutsceneManager?.getState().isPlaying)) {
    if (Date.now() > deadline) throw new Error('the season cutscene could not be skipped');
    await page.keyboard.press('Escape');
    log('  Skipping the season cutscene', 'dim');
    await new Promise((r) => setTimeout(r, 1000));
  }
  return true;
}

export async function verifyInGame(page) {
  return await page.evaluate(() => {
    // Check for signs we're in the actual game:
    // 1. MapManager has a current map loaded
    // 2. No character creator modal visible
    // 3. Game container exists

    const hasMapManager = typeof window.mapManager !== 'undefined';
    const hasCurrentMap = hasMapManager && window.mapManager.getCurrentMap();
    const hasCharacterCreator = document.querySelector('[class*="character-creator"]') ||
                                 document.querySelector('button')?.textContent?.toLowerCase().includes('start');

    // We're in game if we have a map and no character creator
    return hasCurrentMap && !hasCharacterCreator;
  });
}

export async function navigateToMap(page, mapId) {
  log(`Navigating to map: ${mapId}`, 'cyan');

  // Teleport through the game's own transition path (window.debugTeleport,
  // bound by App.tsx). Calling mapManager.loadMap() directly, as this used to,
  // changes the manager but not React's map state: the HUD label changed and
  // the scene kept drawing the village, and every "bear_cave" number this
  // harness ever reported was a village measurement.
  const result = await page.evaluate((targetMap) => {
    if (typeof window.debugTeleport !== 'function') {
      return { success: false, error: 'window.debugTeleport not available' };
    }
    try {
      window.debugTeleport(targetMap);
      const currentMap = window.mapManager?.getCurrentMap();
      return {
        success: true,
        mapId: currentMap?.id || 'unknown',
        mapSize: currentMap ? `${currentMap.width}x${currentMap.height}` : 'unknown',
      };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }, mapId);

  if (result.success) {
    log(`  Loaded map: ${result.mapId} (${result.mapSize})`, 'dim');
    // Wait for new map's textures to load
    await waitForTexturesLoaded(page, 15000);
    await new Promise((r) => setTimeout(r, 500));
  } else {
    log(`  Could not navigate to ${mapId}: ${result.error}`, 'yellow');
  }
}

export async function logCurrentGameState(page) {
  const state = await page.evaluate(() => {
    const mapManager = window.mapManager;
    const currentMap = mapManager?.getCurrentMap();

    return {
      hasMapManager: !!mapManager,
      currentMapId: currentMap?.id || 'none',
      mapSize: currentMap ? `${currentMap.width}x${currentMap.height}` : 'N/A',
      hasPerfMonitor: typeof window.__PERF_MONITOR__ !== 'undefined',
    };
  });

  log(`  Game state: Map=${state.currentMapId} (${state.mapSize}), PerfMonitor=${state.hasPerfMonitor}`, 'dim');
  return state;
}

/**
 * Set up a test character in localStorage to skip character creation
 * This needs to be done BEFORE navigating to the game
 */
export async function setupTestCharacter(page, url) {
  // Navigate to the origin first to set localStorage
  const origin = new URL(url).origin;
  await page.goto(origin, { waitUntil: 'domcontentloaded' });

  // Pre-made test character and game state
  const testGameState = {
    selectedCharacter: {
      characterId: 'character1',
      name: 'TestPlayer',
      skin: 'light',
      hairStyle: 'short',
      hairColor: 'brown',
      eyeColor: 'blue',
      clothesStyle: 'shirt',
      clothesColor: 'green',
      shoesStyle: 'boots',
      shoesColor: 'brown',
      glasses: 'none',
      weapon: 'sword',
    },
    gold: 100,
    forestDepth: 0,
    caveDepth: 0,
    currentMapId: 'village',
    playerPosition: { x: 15, y: 15 },
  };

  await page.evaluate((state) => {
    localStorage.setItem('twilight_game_state', JSON.stringify(state));
  }, testGameState);

  log('  Injected test character into localStorage', 'dim');
}

export async function pinWorld(page, { hour = 10, weather = 'clear' } = {}) {
  const applied = await page.evaluate(({ hour, weather }) => {
    const tm = window.TimeManager;
    const gs = window.gameState;
    if (!tm || !gs) return null;
    // Pinning the season turns it, so say spring's cutscene has been seen or it
    // starts over the world and nothing walks.
    const cutscenes = window.cutsceneManager;
    cutscenes?.loadState(cutscenes.getCompletedCutscenes(), 'spring');
    tm.setTimeOverride({ season: 'Spring', day: 5, hour, minute: 0 });
    gs.setAutomaticWeather(false);
    gs.setWeather(weather);
    return { time: tm.getCurrentTime().timeOfDay, weather: gs.getWeather() };
  }, { hour, weather });
  if (applied) {
    log(`  World pinned: spring day 5, ${hour}:00 (${applied.time}), weather ${applied.weather}`, 'dim');
  } else {
    log('  Warning: could not pin world time/weather (globals missing)', 'yellow');
  }
}

/**
 * Wait for the weather that was falling before pinWorld() to finish fading.
 * Counted with the scene, a wet moment in the real game's weather added up to
 * 70 sprites to every map and failed whichever change was being checked.
 */
export async function waitForClearSky(page, maxMs = 30000) {
  const start = Date.now();
  let clearLooks = 0;
  while (Date.now() - start < maxMs) {
    const drawn = await describeScene(page, Infinity);
    // A few looks running: arriving somewhere wet, the rain starts a moment later.
    clearLooks = drawn.some((line) => line.includes('particles/')) ? 0 : clearLooks + 1;
    if (clearLooks >= 8) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  log('  Weather was still falling; it is left out of the count', 'yellow');
}

/**
 * The scene's cost without any rain, snow or petals still falling. A slow
 * runner cannot always finish the fade in time, and one leftover raindrop
 * failed a change that only altered some wording. Read in one go with the
 * monitor's own count, so both see the same frame.
 */
export async function getSceneWithoutWeather(page) {
  return await page.evaluate(() => {
    const monitor = window.__PERF_MONITOR__;
    if (!monitor) return null;
    const scene = { ...monitor.getMetrics().scene };
    const sources = new Map();
    const walk = (node, visible) => {
      const drawn =
        visible && node.visible !== false && node.renderable !== false && (node.alpha === undefined || node.alpha > 0);
      const source = node.texture?.source;
      if (source && String(source.resource?.src || source.label || '').includes('particles/')) {
        scene.nodes--;
        if (drawn) {
          scene.visibleSprites--;
          sources.set(source.uid, (source.width * source.height * 4) / 1024 / 1024);
        }
      }
      for (const child of node.children || []) walk(child, drawn);
    };
    if (monitor._stage) walk(monitor._stage, true);
    scene.textures -= sources.size;
    for (const mb of sources.values()) scene.textureMB -= mb;
    return scene;
  });
}

/**
 * What the stage is drawing, grouped by parent container and texture file,
 * largest group first. A ceiling breach says "33 sprites where 8 was"; this
 * says which 30 — without it a CI-only overrun cannot be diagnosed at all.
 */
export async function describeScene(page, limit = 8) {
  return await page.evaluate((limit) => {
    const stage = window.__PERF_MONITOR__?._stage;
    if (!stage) return [];
    const groups = new Map();
    const walk = (node, visible, parentName) => {
      const drawn =
        visible && node.visible !== false && node.renderable !== false && (node.alpha === undefined || node.alpha > 0);
      const source = node.texture?.source;
      if (source && drawn) {
        const file = String(source.resource?.src || source.label || `${source.width}x${source.height}`)
          .split('/')
          .slice(-2)
          .join('/');
        const key = `${parentName} :: ${file}`;
        groups.set(key, (groups.get(key) || 0) + 1);
      }
      const name = node.label || node.constructor?.name || '?';
      for (const child of node.children || []) walk(child, drawn, name);
    };
    walk(stage, true, 'stage');
    return [...groups.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([key, count]) => `${count} × ${key}`);
  }, limit);
}

export async function getMetrics(page) {
  return await page.evaluate(() => {
    const monitor = window.__PERF_MONITOR__;
    if (!monitor) return null;
    return monitor.getMetrics();
  });
}

/** Background walker for the 'movement' scenario: one key held at a time, turning every second. */
const WALK_KEYS = ['KeyW', 'KeyD', 'KeyS', 'KeyA'];
let walker = null;

export function startWalker(page) {
  let i = 0;
  let held = null;
  const step = async () => {
    try {
      if (held) await page.keyboard.up(held);
      held = WALK_KEYS[i++ % WALK_KEYS.length];
      await page.keyboard.down(held);
    } catch {
      // page gone — stopWalker will clear the timer
    }
  };
  walker = { timer: setInterval(step, 1000), release: async () => { if (held) await page.keyboard.up(held).catch(() => {}); } };
  void step();
}

export async function stopWalker() {
  if (!walker) return;
  clearInterval(walker.timer);
  await walker.release();
  walker = null;
}
