#!/usr/bin/env node
/**
 * Asset Optimization Script
 *
 * This script optimizes game assets for production:
 * 1. Creates sprite sheets from character animation frames
 * 2. Resizes and compresses individual tile images
 * 3. Preserves originals in /public/assets/
 * 4. Outputs optimized assets to /public/assets-optimized/
 * 5. Validates all PNGs are in RGBA format (not 8-bit colormap)
 * 6. Normalizes all output filenames to lowercase
 *
 * IMPORTANT: Cross-Platform Compatibility (Windows/macOS)
 * -------------------------------------------------------
 * Windows filesystems are case-insensitive, which can create files with
 * mixed casing (e.g., "Spruce_tree.PNG" instead of "spruce_tree.png").
 * These files work locally but break when:
 * - Deployed to case-sensitive servers (Linux, most web hosts)
 * - Referenced with lowercase paths in code (assets.ts)
 * - Fetched by Vite's dev server (case-sensitive URL matching)
 *
 * This script normalizes ALL output filenames to lowercase using the
 * normalizePathCase() function to ensure consistency across platforms.
 *
 * IMPORTANT: PixiJS v8 Compatibility
 * ----------------------------------
 * PixiJS v8 CANNOT decode 8-bit colormap (indexed color) PNGs.
 * All PNG outputs must use `palette: false` in Sharp options to ensure
 * RGBA format output. The script includes a final validation step that
 * scans for and fixes any 8-bit colormap PNGs automatically.
 *
 * If you see "InvalidStateError: The source image could not be decoded"
 * in the browser console, it means a PNG is in 8-bit colormap format.
 *
 * Run: npm run optimize-assets
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import { execSync } from 'child_process';
import { createHash } from 'crypto';
import sharp from 'sharp';

const require = createRequire(import.meta.url);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PUBLIC_DIR = path.join(__dirname, '../public');
const ASSETS_DIR = path.join(PUBLIC_DIR, 'assets');
const OPTIMIZED_DIR = path.join(PUBLIC_DIR, 'assets-optimized');

// Configuration - Image Showcase Quality
// This game prioritises beautiful artwork, so we use higher resolutions than typical games
const SPRITE_SIZE = 1024; // Resize character sprites to 1024x1024 (highest quality - main character is most important)
const NPC_SIZE = 1024; // Resize NPC sprites to 1024x1024 (match player quality for consistency)
const TILE_SIZE = 256;    // Resize tile images to 256x256 (4x game render size, preserves detail)
const FARMING_PLANT_SIZE = 768; // Larger size for farming plant sprites (crops are key visual elements, 768px for 2x2 tile rendering)
const FLOWER_SIZE = 768; // Larger size for decorative flowers like iris (2x2 multi-tile sprites)
const LARGE_FURNITURE_SIZE = 768; // Larger size for multi-tile furniture like beds, sofas (showcase quality)
const TREE_SIZE = 1024; // Extra large for trees (major visual elements, worth the extra quality)
const SHOP_SIZE = 1024; // Extra large for shop buildings (6x6 tiles with lots of detail)
const WITCH_HUT_SIZE = 1024; // Witch hut at 1024px for best quality (major landmark)
const LAKE_SIZE = 2048; // Extra large for magical lake (12x12 multi-tile sprite needs high resolution)
const HOME_SIZE = 1000; // Player home - 15x15 tiles, capped at source resolution (1000x1000px)
const COMPRESSION_QUALITY = 85; // PNG compression quality
const HIGH_QUALITY = 95; // Higher quality for detailed furniture
const SHOWCASE_QUALITY = 97; // Very high quality for showcase assets (trees, NPCs)
const SHOP_QUALITY = 98; // Very high quality for shop buildings (minimal compression)
const WITCH_HUT_QUALITY = 98; // Very high quality for witch hut (large building, minimal compression)
// Animated GIFs become sprite sheets (one PNG grid + a JSON of frame delays)
// that PixiJS plays as AnimatedSprites. Shipped as GIFs they were decoded on
// the main thread by <img> elements laid over the canvas — 313 frames across
// the four of them (design_docs/planned/PERFORMANCE_MOBILE_PLAN.md §5 M1).
const SHEET_FRAME_SIZE = 256; // Each frame is drawn at 64–250 px; the dragonfly at up to 1000 px is the outlier
const SHEET_MAX_FRAMES = 48; // Sheet = 8 × 6 × 256² = 12.6 MB of GPU memory at most, counted per map by the budget test
const SHEET_COLUMNS = 8;
const CUTSCENE_WEBP = { quality: 92, alphaQuality: 100, smartSubsample: true, effort: 5 }; // Full-screen art: high quality, compared side by side with the PNGs
const UI_HUD_BUTTONS = new Set(['satchel.png', 'wallet.png']);
const UI_HUD_BUTTON_MAX = 384; // Sharp on a 3x phone at twice the size they are shown
const ITEM_SIZE = 256; // Resize item sprites to 256x256 (inventory icons, tool sprites)
const ROOM_SIZE = 1920; // Room backgrounds fill the whole viewport — keep native 1920x1080.
                        // Downscaling these is upscaling on any desktop display, and they are
                        // loaded one room at a time, so they are not a mobile memory problem.
const ICON_SIZE = 256; // Resize hand-drawn icons to 256x256 (UI icons replacing emojis, displayed at 16-64px)
const SKI_BACKDROP_MAX = 1920; // Skiing mini-game full-screen backdrops (sky, level bands, clouds)
const SKI_OBSTACLE_MAX = 1024; // Skiing mini-game trees/brambles — scale up close to the camera, need detail
const SKI_PICKUP_MAX = 640; // Skiing mini-game on-course firewood pickups — smaller on screen than obstacles
const SKI_PC_MAX = 1024; // Skiing mini-game player sprite (matches character sprite quality)
const AGILITY_BACKDROP_MAX = 1920; // Test of Agility full-screen backdrops (roof, walls, floor)
const AGILITY_OBSTACLE_MAX = 1024; // Test of Agility crystal obstacle — scales up close to the camera
const AGILITY_PC_MAX = 1024; // Test of Agility mine cart player sprite

console.log('🎨 Starting asset optimization...\n');

/**
 * Normalize a file path to lowercase for cross-platform compatibility.
 * Windows filesystems are case-insensitive, which can create files with
 * mixed casing (e.g., "Spruce_tree.PNG") that break on case-sensitive
 * servers or when referenced with lowercase in code.
 *
 * This function ensures all output filenames are lowercase.
 */
function normalizePathCase(filePath) {
  const dir = path.dirname(filePath);
  const ext = path.extname(filePath).toLowerCase(); // .PNG → .png
  const base = path.basename(filePath, path.extname(filePath)).toLowerCase();
  return path.join(dir, base + ext);
}

/**
 * Delete a file if it exists, handling case-sensitivity issues on Windows.
 * On Windows, if a file exists as "brambles_winter.PNG" and we try to write
 * "brambles_winter.png", Sharp will update the existing file but NOT rename it.
 * This causes issues when the code references the lowercase version.
 *
 * This function deletes the file first to ensure Sharp creates it with the
 * correct casing.
 */
function deleteIfExists(filePath) {
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

// Recursively get all files in a directory
function getAllFiles(dir, fileList = []) {
  const files = fs.readdirSync(dir);

  files.forEach(file => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);

    if (stat.isDirectory()) {
      getAllFiles(filePath, fileList);
    } else {
      fileList.push(filePath);
    }
  });

  return fileList;
}

// Create optimized directory structure (mirrors source structure)
function createDirectories() {
  const dirs = [
    OPTIMIZED_DIR,
    path.join(OPTIMIZED_DIR, 'character1'),
    path.join(OPTIMIZED_DIR, 'tiles'),
    path.join(OPTIMIZED_DIR, 'farming'),
    path.join(OPTIMIZED_DIR, 'herbs'),
    path.join(OPTIMIZED_DIR, 'npcs'),
    path.join(OPTIMIZED_DIR, 'animations'),
    path.join(OPTIMIZED_DIR, 'cutscenes'),
    path.join(OPTIMIZED_DIR, 'witchhut'),
    path.join(OPTIMIZED_DIR, 'cooking'),
    path.join(OPTIMIZED_DIR, 'cauldron'),
    path.join(OPTIMIZED_DIR, 'ui'),
    path.join(OPTIMIZED_DIR, 'icons')
  ];

  dirs.forEach(dir => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });
}

// The character sprite sheets (character1/{down,up,left,right}.png + .json,
// 2048x2048 each) are no longer generated: nothing loaded them — the game
// renders per-frame PNGs from character1/base — and they cost 16 MB of GPU
// each wherever they were touched. utils/spriteSheetLoader.ts went with them.

// Optimize individual tile images
async function optimizeTiles() {
  console.log('🎨 Optimizing tile images...');

  const tilesDir = path.join(ASSETS_DIR, 'tiles');
  if (!fs.existsSync(tilesDir)) {
    console.log('⚠️  No tile images found, skipping...');
    return;
  }

  const allFiles = getAllFiles(tilesDir);
  let optimized = 0;

  for (const inputPath of allFiles) {
    const file = path.basename(inputPath);
    if (!file.match(/\.(png|jpeg|jpg)$/i)) continue;

    // Calculate relative path to preserve directory structure
    // Normalize to lowercase for cross-platform compatibility (Windows creates mixed-case files)
    const relativePath = path.relative(tilesDir, inputPath);
    const outputPath = normalizePathCase(path.join(OPTIMIZED_DIR, 'tiles', relativePath.replace(/\.jpeg$/i, '.png')));

    // Ensure output subdirectory exists
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const originalSize = fs.statSync(inputPath).size;

    // Delete output file if it exists (handles case-sensitivity issues on Windows)
    deleteIfExists(outputPath);

    // Special handling for witch hut - 20x20 tiles (1280x1280px)
    if (file.includes('witch_hut') || inputPath.includes('witchhut')) {
      await sharp(inputPath)
        .resize(WITCH_HUT_SIZE, WITCH_HUT_SIZE, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .png({ palette: false, quality: WITCH_HUT_QUALITY, compressionLevel: 3 }) // Very high quality, minimal compression
        .toFile(outputPath);
    }
    // Special handling for large multi-tile sprites (shop, cottage, mine entrance, garden shed, mushroom house, ruins entrance) - extra large size with very high quality (minimal compression)
    else if (file.includes('shop') || file.includes('cottage') || file.includes('mine_entrance') || file.includes('garden_shed') || file.includes('greenhouse') || file.includes('mushroom_house') || file.includes('ruins_entrance') || file.includes('bear_cave') || file.includes('entrance_wizard_trials')) {
      await sharp(inputPath)
        .resize(SHOP_SIZE, SHOP_SIZE, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .png({ palette: false, quality: SHOP_QUALITY, compressionLevel: 3 }) // Very high quality, minimal compression
        .toFile(outputPath);
    }
    // Special handling for player home - 15x15 tiles, capped at source resolution to avoid blurring
    else if (file.includes('home_')) {
      await sharp(inputPath)
        .resize(HOME_SIZE, HOME_SIZE, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .png({ palette: false, quality: SHOP_QUALITY, compressionLevel: 2 }) // Near-lossless: minimal compression to preserve detail
        .toFile(outputPath);
    }
    // Special handling for magical lake - 12x12 multi-tile sprite needs very high resolution
    else if (file.includes('magical_lake')) {
      await sharp(inputPath)
        .resize(LAKE_SIZE, LAKE_SIZE, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .png({ palette: false, quality: SHOWCASE_QUALITY, compressionLevel: 3 }) // Showcase quality, minimal compression
        .toFile(outputPath);
    }
    // Special handling for trees - highest resolution as they're major visual elements
    else if (file.includes('tree_') || file.includes('_tree') || file.includes('oak_') || file.includes('birch_') || file.includes('spruce_') || file.includes('willow_') || file.includes('fairy_oak') || file.includes('giant_mushroom')) {
      await sharp(inputPath)
        .resize(TREE_SIZE, TREE_SIZE, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .png({ palette: false, quality: SHOWCASE_QUALITY, compressionLevel: 4 }) // Showcase quality for trees
        .toFile(outputPath);
    }
    // Special handling for decorative flowers (iris, pond flowers, ferns, etc.) - multi-tile sprites need higher resolution
    else if (file.includes('iris') || inputPath.includes('wild_iris') || file.includes('pond_flowers') || file.includes('fern') || file.includes('meadow_grass')) {
      await sharp(inputPath)
        .resize(FLOWER_SIZE, FLOWER_SIZE, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .png({ palette: false, quality: SHOWCASE_QUALITY, compressionLevel: 4 }) // Showcase quality for beautiful flowers
        .toFile(outputPath);
    }
    // Special handling for tuft grass - decorative ground cover with fine detail
    else if (file.includes('tuft') || inputPath.includes('tuft')) {
      await sharp(inputPath)
        .resize(FARMING_PLANT_SIZE, FARMING_PLANT_SIZE, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .png({ quality: SHOWCASE_QUALITY, compressionLevel: 4 }) // Showcase quality to preserve grass blade detail
        .toFile(outputPath);
    }
    // Special handling for brambles - 2x2 multi-tile sprites at medium quality (512x512)
    else if (file.includes('brambles') || inputPath.includes('brambles')) {
      await sharp(inputPath)
        .resize(512, 512, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .png({ palette: false, quality: HIGH_QUALITY, compressionLevel: 6 }) // Higher quality for detailed thorns
        .toFile(outputPath);
    }
    // Special handling for mushroom cluster (mushroomMap/mushroom.png) - 2x2 multi-tile sprite at medium quality (512x512)
    // Note: This is different from the small 1x1 mushrooms.png (decorative ground cover)
    else if (inputPath.includes('mushroomMap') && file === 'mushroom.png') {
      await sharp(inputPath)
        .resize(512, 512, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .png({ palette: false, quality: HIGH_QUALITY, compressionLevel: 6 }) // Higher quality for detailed mushrooms
        .toFile(outputPath);
    }
    // Special handling for hazel bushes - 4x4 multi-tile sprites at medium quality (512x512)
    else if (file.includes('hazel_bush') || file.includes('hazel-bush')) {
      await sharp(inputPath)
        .resize(512, 512, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .png({ palette: false, quality: HIGH_QUALITY, compressionLevel: 6 }) // Higher quality for foliage detail
        .toFile(outputPath);
    }
    // Special handling for blueberry bushes - 3x3 multi-tile sprites at medium quality (512x512)
    else if (file.includes('blueberry_bush') || file.includes('blueberry-bush')) {
      await sharp(inputPath)
        .resize(512, 512, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .png({ palette: false, quality: HIGH_QUALITY, compressionLevel: 6 }) // Higher quality for foliage detail
        .toFile(outputPath);
    }
    // Special handling for cave/lava lakes and mine crystals - up to 8x8 multi-tile decorations
    else if (file.includes('cave_lake') || file.includes('lava_lake') || file.includes('mine_crystal')) {
      await sharp(inputPath)
        .resize(TREE_SIZE, TREE_SIZE, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .png({ palette: false, quality: SHOWCASE_QUALITY, compressionLevel: 4 })
        .toFile(outputPath);
    }
    // Special handling for stone columns - up to 8x8 multi-tile cave decoration, needs 1024px
    else if (file.includes('stone_column')) {
      await sharp(inputPath)
        .resize(TREE_SIZE, TREE_SIZE, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .png({ palette: false, quality: SHOWCASE_QUALITY, compressionLevel: 4 })
        .toFile(outputPath);
    }
    // Special handling for large furniture (beds, sofas, rugs, tables, stoves, chimneys, etc.) - keep higher resolution and quality
    else if (file.includes('bed') || file.includes('sofa') || file.includes('rug') || file.includes('table') || file.includes('stove') || file.includes('chimney')) {
      await sharp(inputPath)
        .resize(LARGE_FURNITURE_SIZE, LARGE_FURNITURE_SIZE, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .png({ palette: false, quality: HIGH_QUALITY, compressionLevel: 6 }) // Higher quality, less compression
        .toFile(outputPath);
    }
    // Special handling for brick textures - crop center instead of scaling down
    // Note: Wooden walls should NOT be cropped (they need to show all boards)
    else if (file.includes('brick') && !file.includes('wall')) {
      const metadata = await sharp(inputPath).metadata();
      const cropSize = Math.min(metadata.width, metadata.height) / 5; // Take center 1/5th for medium-sized bricks

      await sharp(inputPath)
        .extract({
          left: Math.floor((metadata.width - cropSize) / 2),
          top: Math.floor((metadata.height - cropSize) / 2),
          width: Math.floor(cropSize),
          height: Math.floor(cropSize)
        })
        .resize(TILE_SIZE, TILE_SIZE, {
          fit: 'cover',
          position: 'centre'
        })
        .png({ palette: false, quality: COMPRESSION_QUALITY, compressionLevel: 9 })
        .toFile(outputPath);
    }
    // Sheet of nine mine stones (each needs its own share of the pixels), the 3x3 tile lift, the lava bridge and the waystone
    else if (file.includes('wall_stones') || file.includes('mine_lift') || file.includes('lava_bridge') || file.includes('waystone')) {
      await sharp(inputPath)
        .resize(512, 512, { fit: 'inside', withoutEnlargement: true })
        .png({ palette: false, quality: COMPRESSION_QUALITY, compressionLevel: 9 })
        .toFile(outputPath);
    }
    // Forest thicket: the repeating middle (four tiles across) and its sheet of nine edge bushes
    else if (file.includes('thicket_')) {
      await sharp(inputPath)
        .resize(512, 512, { fit: 'inside', withoutEnlargement: true })
        .png({ palette: false, quality: COMPRESSION_QUALITY, compressionLevel: 9 })
        .toFile(outputPath);
    }
    // Wooden wall tiles - scale normally to preserve all boards
    else if (file.includes('wall')) {
      await sharp(inputPath)
        .resize(TILE_SIZE, TILE_SIZE, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .png({ palette: false, quality: COMPRESSION_QUALITY, compressionLevel: 9 })
        .toFile(outputPath);
    } else {
      // Regular tiles - scale to fit
      await sharp(inputPath)
        .resize(TILE_SIZE, TILE_SIZE, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .png({ palette: false, quality: COMPRESSION_QUALITY, compressionLevel: 9 })
        .toFile(outputPath);
    }

    const optimizedSize = fs.statSync(outputPath).size;
    const savings = ((1 - optimizedSize / originalSize) * 100).toFixed(1);

    // Show relative path for files in subdirectories
    const displayPath = relativePath.includes(path.sep) ? relativePath : file;
    console.log(`  ✅ ${displayPath}: ${(originalSize / 1024).toFixed(1)}KB → ${(optimizedSize / 1024).toFixed(1)}KB (saved ${savings}%)`);
    optimized++;
  }

  console.log(`\n  Optimized ${optimized} tile images\n`);
}

// Optimize farming sprites
async function optimizeFarming() {
  console.log('🌾 Optimizing farming sprites...');

  const farmingDir = path.join(ASSETS_DIR, 'farming');
  if (!fs.existsSync(farmingDir)) {
    console.log('⚠️  No farming sprites found, skipping...');
    return;
  }

  const allFiles = getAllFiles(farmingDir);
  let optimized = 0;

  for (const inputPath of allFiles) {
    const file = path.basename(inputPath);
    if (!file.match(/\.(png|jpeg|jpg)$/i)) continue;

    // Calculate relative path to preserve directory structure
    // Normalize to lowercase for cross-platform compatibility (Windows creates mixed-case files)
    const relativePath = path.relative(farmingDir, inputPath);
    const outputPath = normalizePathCase(path.join(OPTIMIZED_DIR, 'farming', relativePath.replace(/\.jpeg$/i, '.png')));

    // Ensure output subdirectory exists
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const originalSize = fs.statSync(inputPath).size;

    // Delete output file if it exists (handles case-sensitivity issues on Windows)
    deleteIfExists(outputPath);

    // Orchard fruit trees — tree-scale quality (add new fruit tree keywords here)
    const isOrchardTree = file.includes('apple_tree') || file.includes('pear_tree');
    // Magic beanstalk (8x8 tiles) - towers far above every other crop, needs
    // tree-scale quality or it looks blurry blown up that large.
    const isGiantCrop = file.includes('magic_bean');
    // Plant sprites (seedling, plant_*, wilted, crop stages) - use larger size for visibility
    // Reduced compression level to 5 for better quality (user feedback: less compression needed)
    // Soil sprites (fallow, tilled) - use regular tile size
    const isPlantSprite = file.includes('seedling') || file.includes('plant_') || file.includes('wilted') ||
                          file.includes('_young') || file.includes('_adult');
    const targetSize = isOrchardTree || isGiantCrop ? TREE_SIZE : isPlantSprite ? FARMING_PLANT_SIZE : TILE_SIZE;
    const targetQuality = isOrchardTree || isGiantCrop ? SHOWCASE_QUALITY : isPlantSprite ? HIGH_QUALITY : COMPRESSION_QUALITY;
    const targetCompression = isOrchardTree || isGiantCrop ? 4 : isPlantSprite ? 5 : 9;

    await sharp(inputPath)
      .resize(targetSize, targetSize, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      })
      .png({ palette: false, quality: targetQuality, compressionLevel: targetCompression })
      .toFile(outputPath);

    const optimizedSize = fs.statSync(outputPath).size;
    const savings = ((1 - optimizedSize / originalSize) * 100).toFixed(1);

    // Show relative path for files in subdirectories
    const displayPath = relativePath.includes(path.sep) ? relativePath : file;
    console.log(`  ✅ ${displayPath}: ${(originalSize / 1024).toFixed(1)}KB → ${(optimizedSize / 1024).toFixed(1)}KB (saved ${savings}%)`);
    optimized++;
  }

  console.log(`\n  Optimized ${optimized} farming sprites\n`);
}

// Optimize herb sprites (seeds, plant, harvested crop)
async function optimizeHerbs() {
  console.log('🌿 Optimizing herb sprites...');

  const herbsDir = path.join(ASSETS_DIR, 'herbs');
  if (!fs.existsSync(herbsDir)) {
    console.log('⚠️  No herb sprites found, skipping...');
    return;
  }

  const allFiles = getAllFiles(herbsDir);
  let optimized = 0;

  for (const inputPath of allFiles) {
    const file = path.basename(inputPath);
    if (!file.match(/\.(png|jpeg|jpg)$/i)) continue;

    const relativePath = path.relative(herbsDir, inputPath);
    const outputPath = normalizePathCase(path.join(OPTIMIZED_DIR, 'herbs', relativePath.replace(/\.jpeg$/i, '.png')));

    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const originalSize = fs.statSync(inputPath).size;
    deleteIfExists(outputPath);

    // Herb sprites — same size/quality as farming plant sprites
    await sharp(inputPath)
      .resize(FARMING_PLANT_SIZE, FARMING_PLANT_SIZE, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      })
      .png({ palette: false, quality: HIGH_QUALITY, compressionLevel: 5 })
      .toFile(outputPath);

    const optimizedSize = fs.statSync(outputPath).size;
    const savings = ((1 - optimizedSize / originalSize) * 100).toFixed(1);
    const displayPath = relativePath.includes(path.sep) ? relativePath : file;
    console.log(`  ✅ ${displayPath}: ${(originalSize / 1024).toFixed(1)}KB → ${(optimizedSize / 1024).toFixed(1)}KB (saved ${savings}%)`);
    optimized++;
  }

  console.log(`\n  Optimized ${optimized} herb sprites\n`);
}

// Optimize NPC sprites
async function optimizeNPCs() {
  console.log('👥 Optimizing NPC sprites...');

  const npcsDir = path.join(ASSETS_DIR, 'npcs');
  if (!fs.existsSync(npcsDir)) {
    console.log('⚠️  No NPC sprites found, skipping...');
    return;
  }

  const allFiles = getAllFiles(npcsDir);
  let optimized = 0;

  for (const inputPath of allFiles) {
    const file = path.basename(inputPath);
    if (!file.match(/\.(png|svg)$/i)) continue;

    // Calculate relative path to preserve directory structure
    // Normalize to lowercase for cross-platform compatibility (Windows creates mixed-case files)
    const relativePath = path.relative(npcsDir, inputPath);
    const outputPath = normalizePathCase(path.join(OPTIMIZED_DIR, 'npcs', relativePath));

    // Ensure output subdirectory exists
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // SVGs - just copy (they're already small)
    if (file.endsWith('.svg')) {
      fs.copyFileSync(inputPath, outputPath);
      continue;
    }

    // PNGs - resize and compress at higher resolution for dialogue portraits (key showcase assets)
    const originalSize = fs.statSync(inputPath).size;

    // Delete output file if it exists (handles case-sensitivity issues on Windows)
    deleteIfExists(outputPath);

    // Eugene renders at 3 tiles (~192 CSS px), so a 1024px canvas is 4MB of GPU
    // per frame for detail no screen shows — and he carries four frames (asleep
    // by day, awake at night). 512px still covers a 2x retina render with room
    // to spare, which matters twice over because he lives on the debug NPC
    // showcase, the one map that deliberately holds every NPC at once.
    //
    // The canvas stays square and untrimmed on purpose: his four frames differ
    // only in eye and Z position, so trimming per-frame would let each frame's
    // bounding box drift and the artwork would jitter between frames.
    //
    // Nigel is the same case: seven frames, drawn at the same size, and the village
    // he visits is the map closest to the phone memory budget.
    //
    // Mary has ten frames in the same village, drawn at ~215 CSS px and mostly empty
    // canvas (they share one so she stays put). Her chat portrait keeps its detail.
    //
    // The dog is drawn at ~128 CSS px.
    const size = /^mary_(?!portrait)/.test(file) ? 384 : /^(eugene|nigel|dog|mr)_/.test(file) ? 512 : NPC_SIZE;
    //
    // fit:'inside' (not 'contain') preserves the source aspect ratio exactly instead
    // of padding non-square art out to a square. Padding shifts where the artwork sits
    // inside the texture, and SPRITE_METADATA offsets are tuned against the *source*
    // geometry — which is why the non-square NPCs (cat 2732x2048, witch_wolf and
    // chill_bear 500x530) had to bypass this script and ship as multi-megabyte
    // originals. For an already-square source 'inside' and 'contain' are identical,
    // so nothing else here changes.
    //
    // withoutEnlargement stops small sources being upscaled. Upscaling
    // adds no detail but quadruples GPU memory: witch_wolf at 500x530 costs 1MB as
    // itself and 4MB blown up to 1024x1024. Sprites are scaled to SPRITE_METADATA
    // dimensions at render time regardless of texture size.
    await sharp(inputPath)
      .resize(size, size, {
        fit: 'inside',
        withoutEnlargement: true,
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      })
      .png({ palette: false, quality: SHOWCASE_QUALITY, compressionLevel: 4 }) // Showcase quality for NPCs
      .toFile(outputPath);
    await writeHalfVariant(outputPath, { quality: SHOWCASE_QUALITY });

    const optimizedSize = fs.statSync(outputPath).size;
    const savings = ((1 - optimizedSize / originalSize) * 100).toFixed(1);

    // Show relative path for files in subdirectories
    const displayPath = relativePath.includes(path.sep) ? relativePath : file;
    console.log(`  ✅ ${displayPath}: ${(originalSize / 1024).toFixed(1)}KB → ${(optimizedSize / 1024).toFixed(1)}KB (saved ${savings}%)`);
    optimized++;
  }

  console.log(`\n  Optimized ${optimized} NPC sprites\n`);
}

// Turn each animated GIF into a sprite sheet PNG plus a JSON sidecar.
//
// Frames past SHEET_MAX_FRAMES are dropped from the end rather than sampled:
// consecutive frames keep the motion smooth (a bee at 120 ms per frame), at
// the cost of a shorter loop with a jump at the wrap. Sampling every nth frame
// keeps the loop but turns 60 ms flight into 260 ms stop-motion, which reads
// far worse for an insect. The dragonfly (209 frames) is the one that pays.
async function buildAnimationSheet(inputPath, outputBase) {
  const meta = await sharp(inputPath, { animated: true }).metadata();
  const pages = meta.pages ?? 1;
  const pageHeight = meta.pageHeight ?? meta.height;
  const frameCount = Math.min(pages, SHEET_MAX_FRAMES);
  const columns = Math.min(SHEET_COLUMNS, frameCount);
  const rows = Math.ceil(frameCount / columns);

  // All pages stacked vertically, fully composited (libvips applies GIF disposal).
  const strip = await sharp(inputPath, { animated: true }).png().toBuffer();
  const composites = [];
  for (let i = 0; i < frameCount; i++) {
    const frame = await sharp(strip)
      .extract({ left: 0, top: i * pageHeight, width: meta.width, height: pageHeight })
      .resize(SHEET_FRAME_SIZE, SHEET_FRAME_SIZE, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .png()
      .toBuffer();
    composites.push({
      input: frame,
      left: (i % columns) * SHEET_FRAME_SIZE,
      top: Math.floor(i / columns) * SHEET_FRAME_SIZE,
    });
  }

  await sharp({
    create: {
      width: columns * SHEET_FRAME_SIZE,
      height: rows * SHEET_FRAME_SIZE,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(composites)
    // palette: false like every other output. Without it the sheet is written as
    // an 8-bit colormap PNG and relies on validateAndFixColormapPNGs() to convert
    // it back — which shells out to `find` and does nothing on Windows, so every
    // run there rewrote the sheets with different bytes.
    .png({ palette: false, quality: HIGH_QUALITY, compressionLevel: 6 })
    .toFile(`${outputBase}.sheet.png`);

  const delays = (meta.delay ?? []).slice(0, frameCount);
  while (delays.length < frameCount) delays.push(delays[delays.length - 1] ?? 100);
  fs.writeFileSync(
    `${outputBase}.sheet.json`,
    JSON.stringify({
      frameWidth: SHEET_FRAME_SIZE,
      frameHeight: SHEET_FRAME_SIZE,
      columns,
      frames: frameCount,
      sourceFrames: pages,
      delays,
    })
  );
  return { frameCount, pages, columns, rows };
}

// Animated GIFs → sprite sheets
async function optimizeAnimations() {
  console.log('🎬 Building sprite sheets from animated GIFs...');

  const animationsDir = path.join(ASSETS_DIR, 'animations');
  if (!fs.existsSync(animationsDir)) {
    console.log('⚠️  No animations found, skipping...');
    return;
  }

  const allFiles = getAllFiles(animationsDir);
  let built = 0;

  for (const inputPath of allFiles) {
    const file = path.basename(inputPath);
    if (!file.match(/\.gif$/i)) continue;

    // Preserve directory structure; lowercase for cross-platform consistency.
    const relativePath = path.relative(animationsDir, inputPath);
    const outputBase = normalizePathCase(
      path.join(OPTIMIZED_DIR, 'animations', relativePath.replace(/\.gif$/i, ''))
    );
    fs.mkdirSync(path.dirname(outputBase), { recursive: true });
    // The GIF itself is no longer shipped.
    deleteIfExists(`${outputBase}.gif`);

    try {
      const { frameCount, pages, columns, rows } = await buildAnimationSheet(inputPath, outputBase);
      const size = fs.statSync(`${outputBase}.sheet.png`).size;
      const displayPath = relativePath.includes(path.sep) ? relativePath : file;
      const dropped = pages > frameCount ? ` (${pages - frameCount} of ${pages} frames dropped)` : '';
      console.log(
        `  ✅ ${displayPath}: ${frameCount} frames, ${columns}×${rows} sheet, ${(size / 1024).toFixed(0)}KB${dropped}`
      );
      built++;
    } catch (error) {
      console.log(`  ❌ ${file}: sheet build failed — ${error.message}`);
    }
  }

  console.log(`\n  Built ${built} sprite sheet(s)\n`);
}

// Optimize cutscene images
async function optimizeCutscenes() {
  console.log('🎬 Optimizing cutscene images...');

  const cutscenesDir = path.join(ASSETS_DIR, 'cutscenes');
  if (!fs.existsSync(cutscenesDir)) {
    console.log('⚠️  No cutscene images found, skipping...');
    return;
  }

  const allFiles = getAllFiles(cutscenesDir);
  let optimized = 0;

  for (const inputPath of allFiles) {
    const file = path.basename(inputPath);
    if (!file.match(/\.(png|jpeg|jpg)$/i)) continue;

    // Calculate relative path to preserve directory structure
    // Normalize to lowercase for cross-platform compatibility (Windows creates mixed-case files)
    const relativePath = path.relative(cutscenesDir, inputPath);
    const outputPath = normalizePathCase(path.join(OPTIMIZED_DIR, 'cutscenes', relativePath)).replace(/\.(png|jpe?g)$/, '.webp');

    // Ensure output subdirectory exists
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const originalSize = fs.statSync(inputPath).size;

    // WebP, not PNG: the title screen composites a whole season's layers before
    // the player can tap Play, and as PNGs that was 6-10 MB. Lossy output is not
    // bit-identical across platforms, so it goes through the source manifest
    // (see JPEG_MANIFEST_PATH). Kept at the source size: CSS scales it to cover
    // the screen, and enlarging here would only add bytes.
    const manifestKey = jpegManifestKey(outputPath);
    const settings = JSON.stringify({ webp: CUTSCENE_WEBP });
    const sourceHash = sha256File(inputPath);
    const entry = jpegManifest[manifestKey];
    if (entry?.source === sourceHash && entry?.settings === settings && fs.existsSync(outputPath)) {
      console.log(`  ⏭️  ${file}: unchanged, keeping the existing WebP`);
      continue;
    }
    await sharp(inputPath).webp(CUTSCENE_WEBP).toFile(outputPath);
    jpegManifest[manifestKey] = { source: sourceHash, settings };

    const optimizedSize = fs.statSync(outputPath).size;
    const savings = ((1 - optimizedSize / originalSize) * 100).toFixed(1);

    // Show relative path for files in subdirectories
    const displayPath = relativePath.includes(path.sep) ? relativePath : file;
    console.log(`  ✅ ${displayPath}: ${(originalSize / 1024).toFixed(1)}KB → ${(optimizedSize / 1024).toFixed(1)}KB (saved ${savings}%)`);
    optimized++;
  }

  console.log(`\n  Optimized ${optimized} cutscene image(s)\n`);
}

// Optimize skiing mini-game canvas assets (backdrops, obstacles, pickups, player sprite)
// Note: the "banked" inventory icon versions (skis.png, low/medium/fine_quality_wood.png) are
// handled separately by optimizeItems() — this only processes the ski_-prefixed gameplay canvas
// assets plus the player sprite, which are not tile/item sprites.
async function optimizeSkiingGame() {
  console.log('⛷️  Optimizing skiing mini-game assets...');

  const skiingDir = path.join(ASSETS_DIR, 'skiing_game');
  if (!fs.existsSync(skiingDir)) {
    console.log('  ℹ️  No skiing_game directory found, skipping...\n');
    return;
  }

  const BACKDROP_FILES = new Set([
    'ski_sunny_sky.png',
    'ski_overcast_sky.png',
    'ski_level1.png',
    'ski_level2.png',
  ]);
  // Clouds are small wispy shapes on an otherwise-transparent 1920x1600 canvas (same padding
  // issue the obstacle sprites originally had). Unlike the obstacle/pickup/player sprites —
  // which the artist now crops by hand, since their bounding box also drives collision sizing
  // — clouds are purely decorative, so it's safe to auto-trim them here.
  const CLOUD_FILES = new Set(['ski_cloud1.png', 'ski_cloud2.png', 'ski_cloud3.png', 'ski_cloud4.png', 'ski_cloud5.png']);
  const OBSTACLE_FILES = new Set([
    'ski_needle_tree.png',
    'ski_spruce.png',
    'ski_birch.png',
    'ski_brambles.png',
  ]);
  const PICKUP_FILES = new Set([
    'ski_low_quality_wood.png',
    'ski_medium_quality_wood.png',
    'ski_fine_firewood.png',
  ]);
  const PC_FILES = new Set(['skiing_male_pc.png']);

  const allFiles = getAllFiles(skiingDir);
  let optimized = 0;

  for (const inputPath of allFiles) {
    const file = path.basename(inputPath);
    if (!file.match(/\.(png|jpeg|jpg)$/i)) continue;

    // The banked inventory icons live under items/ via optimizeItems() — skip their sources here
    if (
      !BACKDROP_FILES.has(file) &&
      !CLOUD_FILES.has(file) &&
      !OBSTACLE_FILES.has(file) &&
      !PICKUP_FILES.has(file) &&
      !PC_FILES.has(file)
    ) {
      continue;
    }

    const outputPath = normalizePathCase(path.join(OPTIMIZED_DIR, 'skiing_game', file.replace(/\.jpeg$/i, '.png')));
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const originalSize = fs.statSync(inputPath).size;
    deleteIfExists(outputPath);

    const maxSize = BACKDROP_FILES.has(file) || CLOUD_FILES.has(file)
      ? SKI_BACKDROP_MAX
      : OBSTACLE_FILES.has(file)
      ? SKI_OBSTACLE_MAX
      : PC_FILES.has(file)
      ? SKI_PC_MAX
      : SKI_PICKUP_MAX;
    const quality = PICKUP_FILES.has(file) ? HIGH_QUALITY : SHOWCASE_QUALITY;

    // Preserve the source aspect ratio (these aren't square) — just cap the largest dimension.
    // Obstacle/pickup/player source files are pre-cropped to their visible content by hand —
    // don't auto-trim those. Clouds are the one category still safe to auto-trim (see above).
    let pipeline = sharp(inputPath);
    if (CLOUD_FILES.has(file)) pipeline = pipeline.trim();
    await pipeline
      .resize(maxSize, maxSize, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .png({ palette: false, quality, compressionLevel: 6 })
      .toFile(outputPath);

    const optimizedSize = fs.statSync(outputPath).size;
    const savings = ((1 - optimizedSize / originalSize) * 100).toFixed(1);
    console.log(`  ✅ ${file}: ${(originalSize / 1024).toFixed(1)}KB → ${(optimizedSize / 1024).toFixed(1)}KB (saved ${savings}%)`);
    optimized++;
  }

  console.log(`\n  Optimized ${optimized} skiing mini-game asset(s)\n`);
}

// Note: these are bespoke canvas assets for the Test of Agility mini-game (mine cart
// backdrops, obstacle, player sprite), not tile/item sprites — mirrors optimizeSkiingGame()
// above. Source files are already alpha-cropped by hand, so no auto-trim step is needed.
async function optimizeTestOfAgility() {
  console.log('⛏️  Optimizing Test of Agility mini-game assets...');

  const agilityDir = path.join(ASSETS_DIR, 'test_of_agility');
  if (!fs.existsSync(agilityDir)) {
    console.log('  ℹ️  No test_of_agility directory found, skipping...\n');
    return;
  }

  const BACKDROP_FILES = new Set([
    'cart_game_roof.png',
    'cart_game_layer1.png',
    'cart_game_layer2.png',
    'cart_game_layer3.png',
    'cart_game_floor.png',
  ]);
  const OBSTACLE_FILES = new Set(['crystal.png']);
  const PC_FILES = new Set(['mine_cart_male.png']);

  const allFiles = getAllFiles(agilityDir);
  let optimized = 0;

  for (const inputPath of allFiles) {
    const file = path.basename(inputPath);
    if (!file.match(/\.(png|jpeg|jpg)$/i)) continue;

    if (!BACKDROP_FILES.has(file) && !OBSTACLE_FILES.has(file) && !PC_FILES.has(file)) {
      continue;
    }

    const outputPath = normalizePathCase(path.join(OPTIMIZED_DIR, 'test_of_agility', file.replace(/\.jpeg$/i, '.png')));
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const originalSize = fs.statSync(inputPath).size;
    deleteIfExists(outputPath);

    const maxSize = BACKDROP_FILES.has(file)
      ? AGILITY_BACKDROP_MAX
      : OBSTACLE_FILES.has(file)
      ? AGILITY_OBSTACLE_MAX
      : AGILITY_PC_MAX;

    // Preserve the source aspect ratio (these aren't square) — just cap the largest dimension.
    await sharp(inputPath)
      .resize(maxSize, maxSize, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .png({ palette: false, quality: SHOWCASE_QUALITY, compressionLevel: 6 })
      .toFile(outputPath);

    const optimizedSize = fs.statSync(outputPath).size;
    const savings = ((1 - optimizedSize / originalSize) * 100).toFixed(1);
    console.log(`  ✅ ${file}: ${(originalSize / 1024).toFixed(1)}KB → ${(optimizedSize / 1024).toFixed(1)}KB (saved ${savings}%)`);
    optimized++;
  }

  console.log(`\n  Optimized ${optimized} Test of Agility mini-game asset(s)\n`);
}

// Optimize witch hut assets
async function optimizeWitchHut() {
  console.log('🏚️  Optimizing witch hut assets...');

  const witchHutDir = path.join(ASSETS_DIR, 'witchhut');
  if (!fs.existsSync(witchHutDir)) {
    console.log('⚠️  No witch hut assets found, skipping...');
    return;
  }

  const allFiles = getAllFiles(witchHutDir);
  let optimized = 0;

  for (const inputPath of allFiles) {
    const file = path.basename(inputPath);
    if (!file.match(/\.(png|jpeg|jpg)$/i)) continue;

    // Calculate relative path to preserve directory structure
    // Normalize to lowercase for cross-platform compatibility (Windows creates mixed-case files)
    const relativePath = path.relative(witchHutDir, inputPath);
    const outputPath = normalizePathCase(path.join(OPTIMIZED_DIR, 'witchhut', relativePath.replace(/\.jpeg$/i, '.png')));

    // Ensure output subdirectory exists
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const originalSize = fs.statSync(inputPath).size;

    // Delete output file if it exists (handles case-sensitivity issues on Windows)
    deleteIfExists(outputPath);

    // Witch hut - 20x20 tiles (1280x1280px) with very high quality
    await sharp(inputPath)
      .resize(WITCH_HUT_SIZE, WITCH_HUT_SIZE, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      })
      .png({ palette: false, quality: WITCH_HUT_QUALITY, compressionLevel: 3 }) // Very high quality, minimal compression
      .toFile(outputPath);

    const optimizedSize = fs.statSync(outputPath).size;
    const savings = ((1 - optimizedSize / originalSize) * 100).toFixed(1);

    // Show relative path for files in subdirectories
    const displayPath = relativePath.includes(path.sep) ? relativePath : file;
    console.log(`  ✅ ${displayPath}: ${(originalSize / 1024).toFixed(1)}KB → ${(optimizedSize / 1024).toFixed(1)}KB (saved ${savings}%)`);
    optimized++;
  }

  console.log(`\n  Optimized ${optimized} witch hut asset(s)\n`);
}

// Optimize cooking/food sprites
const COOKING_SIZE = 256; // Food images at 256x256 for inventory icons
async function optimizeCooking() {
  console.log('🍳 Optimizing cooking sprites...');

  const cookingDir = path.join(ASSETS_DIR, 'cooking');
  if (!fs.existsSync(cookingDir)) {
    console.log('⚠️  No cooking sprites found, skipping...');
    return;
  }

  const allFiles = getAllFiles(cookingDir);
  let optimized = 0;

  for (const inputPath of allFiles) {
    const file = path.basename(inputPath);
    if (!file.match(/\.(png|jpeg|jpg)$/i)) continue;

    // Calculate relative path to preserve directory structure
    // Normalize to lowercase for cross-platform compatibility (Windows creates mixed-case files)
    const relativePath = path.relative(cookingDir, inputPath);
    const outputPath = normalizePathCase(path.join(OPTIMIZED_DIR, 'cooking', relativePath.replace(/\.jpeg$/i, '.png')));

    // Ensure output subdirectory exists
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const originalSize = fs.statSync(inputPath).size;

    // Delete output file if it exists (handles case-sensitivity issues on Windows)
    deleteIfExists(outputPath);

    await sharp(inputPath)
      .resize(COOKING_SIZE, COOKING_SIZE, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      })
      .png({ palette: false, quality: HIGH_QUALITY, compressionLevel: 6 })
      .toFile(outputPath);

    const optimizedSize = fs.statSync(outputPath).size;
    const savings = ((1 - optimizedSize / originalSize) * 100).toFixed(1);

    console.log(`  ✅ ${file}: ${(originalSize / 1024).toFixed(1)}KB → ${(optimizedSize / 1024).toFixed(1)}KB (saved ${savings}%)`);
    optimized++;
  }

  console.log(`\n  Optimized ${optimized} cooking sprite(s)\n`);
}

// Optimize cauldron animation frames
async function optimizeCauldron() {
  console.log('🧙 Optimizing cauldron animation frames...');

  const cauldronDir = path.join(ASSETS_DIR, 'cauldron');
  if (!fs.existsSync(cauldronDir)) {
    console.log('⚠️  No cauldron assets found, skipping...');
    return;
  }

  const allFiles = getAllFiles(cauldronDir);
  let optimized = 0;

  for (const inputPath of allFiles) {
    const file = path.basename(inputPath);
    if (!file.match(/\.(png|jpeg|jpg)$/i)) continue;

    // Calculate relative path to preserve directory structure
    // Normalize to lowercase for cross-platform compatibility (Windows creates mixed-case files)
    const relativePath = path.relative(cauldronDir, inputPath);
    const outputPath = normalizePathCase(path.join(OPTIMIZED_DIR, 'cauldron', relativePath.replace(/\.jpeg$/i, '.png')));

    // Ensure output subdirectory exists
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const originalSize = fs.statSync(inputPath).size;

    // Delete output file if it exists (handles case-sensitivity issues on Windows)
    deleteIfExists(outputPath);

    // Resize to 256x256 for tile-size animation frames
    // IMPORTANT: palette: false forces RGBA output (PixiJS v8 can't decode 8-bit colormap PNGs)
    await sharp(inputPath)
      .resize(256, 256, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      })
      .png({ palette: false, quality: HIGH_QUALITY, compressionLevel: 9 })
      .toFile(outputPath);

    const optimizedSize = fs.statSync(outputPath).size;
    const savings = ((1 - optimizedSize / originalSize) * 100).toFixed(1);

    console.log(`  ✅ ${file}: ${(originalSize / 1024).toFixed(1)}KB → ${(optimizedSize / 1024).toFixed(1)}KB (saved ${savings}%)`);
    optimized++;
  }

  console.log(`\n  Optimized ${optimized} cauldron frame(s)\n`);
}

// Optimize UI sprites (bookshelf, wallet, etc.)
// IMPORTANT: Preserves original aspect ratios - only compresses, doesn't resize
async function optimizeUI() {
  console.log('🎨 Optimizing UI sprites...');

  const uiDir = path.join(ASSETS_DIR, 'ui');
  if (!fs.existsSync(uiDir)) {
    console.log('⚠️  No UI sprites found, skipping...');
    return;
  }

  const allFiles = getAllFiles(uiDir);
  let optimized = 0;

  for (const inputPath of allFiles) {
    const file = path.basename(inputPath);
    if (!file.match(/\.(png|jpeg|jpg)$/i)) continue;

    // Calculate relative path to preserve directory structure
    // Normalize to lowercase for cross-platform compatibility (Windows creates mixed-case files)
    const relativePath = path.relative(uiDir, inputPath);
    const outputPath = normalizePathCase(path.join(OPTIMIZED_DIR, 'ui', relativePath.replace(/\.jpeg$/i, '.png')));

    // Ensure output subdirectory exists
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const originalSize = fs.statSync(inputPath).size;

    // Delete output file if it exists (handles case-sensitivity issues on Windows)
    deleteIfExists(outputPath);

    // UI sprites: Preserve original dimensions and aspect ratio
    // Only compress - do NOT resize to avoid stretching artwork. The exceptions are
    // the HUD buttons: square art shown at ~60px, which was 2 MB of the first load.
    await (UI_HUD_BUTTONS.has(file)
      ? sharp(inputPath).resize(UI_HUD_BUTTON_MAX, UI_HUD_BUTTON_MAX, { fit: 'inside', withoutEnlargement: true })
      : sharp(inputPath))
      .png({ palette: false, quality: HIGH_QUALITY, compressionLevel: 6 })
      .toFile(outputPath);

    const optimizedSize = fs.statSync(outputPath).size;
    const savings = ((1 - optimizedSize / originalSize) * 100).toFixed(1);

    console.log(`  ✅ ${file}: ${(originalSize / 1024).toFixed(1)}KB → ${(optimizedSize / 1024).toFixed(1)}KB (saved ${savings}%)`);
    optimized++;
  }

  console.log(`\n  Optimized ${optimized} UI sprite(s)\n`);
}

async function optimizeItems() {
  console.log('🎒 Optimizing item sprites...');

  const itemsDir = path.join(ASSETS_DIR, 'items');

  if (!fs.existsSync(itemsDir)) {
    console.log('  ℹ️  No items directory found, skipping...\n');
    return;
  }

  const allFiles = getAllFiles(itemsDir);
  let optimized = 0;

  for (const inputPath of allFiles) {
    const file = path.basename(inputPath);
    if (!file.match(/\.(png|jpeg|jpg)$/i)) continue;

    // Calculate relative path to preserve directory structure (e.g., grocery/egg.png)
    const relativePath = path.relative(itemsDir, inputPath);
    const outputPath = normalizePathCase(path.join(OPTIMIZED_DIR, 'items', relativePath.replace(/\.jpeg$/i, '.png')));

    // Ensure output subdirectory exists
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const originalSize = fs.statSync(inputPath).size;

    // Delete existing output if it exists
    deleteIfExists(outputPath);

    // Furniture sprites (beds, sofas, etc.) need larger resolution — they render as multi-tile placed items
    if (relativePath.startsWith('furniture' + path.sep) || relativePath.startsWith('furniture/')) {
      // Room wallpaper overlays: preserve aspect ratio at 1920×1080 max, no transparent padding
      if ((file.includes('wallpaper') || file.includes('curtains')) && !file.includes('thumbnail')) {
        await sharp(inputPath)
          .resize(1920, 1080, {
            fit: 'inside',
            withoutEnlargement: true,
          })
          .png({ palette: false, quality: SHOWCASE_QUALITY, compressionLevel: 4 })
          .toFile(outputPath);
      } else {
        await sharp(inputPath)
          .resize(LARGE_FURNITURE_SIZE, LARGE_FURNITURE_SIZE, {
            fit: 'contain',
            background: { r: 0, g: 0, b: 0, alpha: 0 },
            withoutEnlargement: true,
          })
          .png({ palette: false, quality: HIGH_QUALITY, compressionLevel: 4 })
          .toFile(outputPath);
      }
    } else {
    // Optimize item sprites to 256x256 with good quality
    await sharp(inputPath)
      .resize(ITEM_SIZE, ITEM_SIZE, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      })
      .png({ palette: false, quality: HIGH_QUALITY, compressionLevel: 6 })
      .toFile(outputPath);
    }

    const optimizedSize = fs.statSync(outputPath).size;
    const savings = ((1 - optimizedSize / originalSize) * 100).toFixed(1);

    // Show relative path for files in subdirectories
    const displayPath = relativePath.includes(path.sep) ? relativePath : file;
    console.log(`  ✅ ${displayPath}: ${(originalSize / 1024).toFixed(1)}KB → ${(optimizedSize / 1024).toFixed(1)}KB (saved ${savings}%)`);
    optimized++;
  }

  console.log(`\n  Optimized ${optimized} item sprite(s)\n`);
}

// Optimize hand-drawn icons (emoji replacements)
async function optimizeIcons() {
  console.log('🎯 Optimizing hand-drawn icons...');

  const iconsDir = path.join(ASSETS_DIR, 'icons');
  if (!fs.existsSync(iconsDir)) {
    console.log('⚠️  No icons found, skipping...');
    return;
  }

  const allFiles = getAllFiles(iconsDir);
  let optimized = 0;

  for (const inputPath of allFiles) {
    const file = path.basename(inputPath);
    if (!file.match(/\.(png|jpeg|jpg)$/i)) continue;

    // Calculate relative path to preserve directory structure (e.g., actions/hand.png)
    const relativePath = path.relative(iconsDir, inputPath);
    const outputPath = normalizePathCase(path.join(OPTIMIZED_DIR, 'icons', relativePath.replace(/\.jpeg$/i, '.png')));

    // Ensure output subdirectory exists
    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const originalSize = fs.statSync(inputPath).size;

    // Delete output file if it exists (handles case-sensitivity issues on Windows)
    deleteIfExists(outputPath);

    await sharp(inputPath)
      .resize(ICON_SIZE, ICON_SIZE, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      })
      .png({ palette: false, quality: HIGH_QUALITY, compressionLevel: 6 })
      .toFile(outputPath);

    const optimizedSize = fs.statSync(outputPath).size;
    const savings = ((1 - optimizedSize / originalSize) * 100).toFixed(1);

    // Show relative path for files in subdirectories
    const displayPath = relativePath.includes(path.sep) ? relativePath : file;
    console.log(`  ✅ ${displayPath}: ${(originalSize / 1024).toFixed(1)}KB → ${(optimizedSize / 1024).toFixed(1)}KB (saved ${savings}%)`);
    optimized++;
  }

  console.log(`\n  Optimized ${optimized} icon(s)\n`);
}

/**
 * Validate and fix any 8-bit colormap PNGs
 * PixiJS v8 cannot decode 8-bit colormap PNGs - they must be RGBA format
 * This function scans all optimized PNGs and converts any that are in colormap format
 */
async function validateAndFixColormapPNGs() {
  console.log('🔍 Validating PNG formats (checking for 8-bit colormap issues)...');

  // execSync is already imported at the top of the file

  // Find all 8-bit colormap PNGs using the file command
  let colormapFiles = [];
  try {
    const result = execSync(
      `find "${OPTIMIZED_DIR}" -name "*.png" -exec sh -c 'file "$1" | grep -q "8-bit colormap" && echo "$1"' _ {} \\;`,
      { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }
    ).trim();
    colormapFiles = result.split('\n').filter(f => f.length > 0);
  } catch (err) {
    // find returns non-zero if no matches, which is fine
    colormapFiles = [];
  }

  if (colormapFiles.length === 0) {
    console.log('  ✅ All PNGs are in RGBA format (PixiJS compatible)');
    return;
  }

  console.log(`  ⚠️  Found ${colormapFiles.length} 8-bit colormap PNG(s) - converting to RGBA...`);

  let fixed = 0;
  let failed = 0;

  for (const file of colormapFiles) {
    try {
      const tempFile = file + '.tmp';
      await sharp(file)
        .png({ palette: false, compressionLevel: 9 })
        .toFile(tempFile);
      fs.renameSync(tempFile, file);
      fixed++;
      console.log(`  ✅ Fixed: ${path.basename(file)}`);
    } catch (err) {
      failed++;
      console.error(`  ❌ Failed to fix: ${path.basename(file)} - ${err.message}`);
    }
  }

  console.log(`  📊 Validation complete: ${fixed} fixed, ${failed} failed`);

  if (failed > 0) {
    console.warn('  ⚠️  Some files could not be converted. Check the errors above.');
  }
}

const LAMP_SIZE = 1024; // Lamp posts at 1024x1024 — prominent decorative objects

// Optimize light sprites (lamp posts, lanterns)
async function optimizeLights() {
  console.log('💡 Optimizing light sprites...');

  const lightsDir = path.join(ASSETS_DIR, 'lights');
  if (!fs.existsSync(lightsDir)) {
    console.log('⚠️  No light sprites found, skipping...');
    return;
  }

  const allFiles = getAllFiles(lightsDir);
  let optimized = 0;

  for (const inputPath of allFiles) {
    const file = path.basename(inputPath);
    if (!file.match(/\.png$/i)) continue;

    const relativePath = path.relative(lightsDir, inputPath);
    const outputPath = normalizePathCase(path.join(OPTIMIZED_DIR, 'lights', relativePath));

    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const originalSize = fs.statSync(inputPath).size;

    deleteIfExists(outputPath);

    await sharp(inputPath)
      .resize(LAMP_SIZE, LAMP_SIZE, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      })
      .png({ palette: false, quality: SHOWCASE_QUALITY, compressionLevel: 4 })
      .toFile(outputPath);

    const optimizedSize = fs.statSync(outputPath).size;
    const savings = ((1 - optimizedSize / originalSize) * 100).toFixed(1);

    const displayPath = relativePath.includes(path.sep) ? relativePath : file;
    console.log(`  ✅ ${displayPath}: ${(originalSize / 1024).toFixed(1)}KB → ${(optimizedSize / 1024).toFixed(1)}KB (saved ${savings}%)`);
    optimized++;
  }

  console.log(`\n  Optimised ${optimized} light sprites\n`);
}

// Main execution
async function optimizeSeasonal() {
  console.log('🎪 Optimising seasonal event decorations...');

  const seasonalDir = path.join(ASSETS_DIR, 'seasonal');
  if (!fs.existsSync(seasonalDir)) {
    console.log('  ℹ️  No seasonal directory found, skipping...\n');
    return;
  }

  const allFiles = getAllFiles(seasonalDir);
  let optimized = 0;

  for (const inputPath of allFiles) {
    const file = path.basename(inputPath);
    if (!file.match(/\.(png|jpeg|jpg)$/i)) continue;

    const relativePath = path.relative(seasonalDir, inputPath);
    const outputPath = normalizePathCase(
      path.join(OPTIMIZED_DIR, 'seasonal', relativePath.replace(/\.jpeg$/i, '.png'))
    );

    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const originalSize = fs.statSync(inputPath).size;
    deleteIfExists(outputPath);

    // Trees and tall decorations (maypole, yule_tree) at tree quality
    if (file.includes('tree') || file.includes('maypole')) {
      await sharp(inputPath)
        .resize(TREE_SIZE, TREE_SIZE, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png({ palette: false, quality: SHOWCASE_QUALITY, compressionLevel: 4 })
        .toFile(outputPath);
    } else {
      // Other seasonal items (bonfire, harvest_table) at large furniture quality
      await sharp(inputPath)
        .resize(LARGE_FURNITURE_SIZE, LARGE_FURNITURE_SIZE, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png({ palette: false, quality: HIGH_QUALITY, compressionLevel: 6 })
        .toFile(outputPath);
    }

    const optimizedSize = fs.statSync(outputPath).size;
    const savings = ((1 - optimizedSize / originalSize) * 100).toFixed(1);
    console.log(`  ✅ ${file}: ${(originalSize / 1024).toFixed(1)}KB → ${(optimizedSize / 1024).toFixed(1)}KB (saved ${savings}%)`);
    optimized++;
  }

  console.log(`\n  Optimised ${optimized} seasonal decoration(s)\n`);
}

/**
 * Generic directory optimiser for asset folders that previously had no coverage
 * at all, and so were referenced straight from /assets/ at full source
 * resolution. Each of these is loaded as a GPU texture, where cost is
 * width x height x 4 bytes regardless of how well the PNG compresses on disk —
 * six 2064x2064 fairy sprites are 17MB each in video memory, which is what put
 * mobile Safari over its per-tab budget.
 *
 * Always fit:'inside' with withoutEnlargement so the source aspect ratio is
 * preserved exactly and nothing is upscaled — see the note in optimizeNPCs().
 */
/**
 * Suffix of the half-resolution sibling written next to player and NPC sprites.
 * Must match HALF_RESOLUTION_SUFFIX in utils/textureVariants.ts.
 */
const HALF_SUFFIX = '@half';

/**
 * Write a half-resolution sibling (`name@half.png`) of an optimised PNG.
 *
 * Phones load these instead of the full file (utils/textureVariants.ts). The
 * player and NPCs are drawn at ~150–200 CSS px, so a 1024px frame is 4MB of
 * GPU memory for detail no phone screen shows — the village's ten NPCs alone
 * were 86MB, the player's pinned frames 64MB. Desktop keeps the full file,
 * which also serves as the dialogue portrait. `withoutEnlargement` and
 * fit:'inside' for the same reasons as the full-size pass.
 */
async function writeHalfVariant(outputPath, { quality, compressionLevel = 4 }) {
  const ext = path.extname(outputPath);
  if (!/^\.(png|jpe?g)$/i.test(ext)) return null;
  const halfPath = outputPath.slice(0, -ext.length) + HALF_SUFFIX + ext;
  const meta = await sharp(outputPath).metadata();
  const w = Math.max(1, Math.round((meta.width || 2) / 2));
  const h = Math.max(1, Math.round((meta.height || 2) / 2));
  deleteIfExists(halfPath);
  const pipeline = sharp(outputPath).resize(w, h, {
    fit: 'inside',
    withoutEnlargement: true,
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  });
  await (/\.png$/i.test(ext)
    ? pipeline.png({ palette: false, quality, compressionLevel })
    : pipeline.jpeg(jpegOptions(quality))
  ).toFile(halfPath);
  return halfPath;
}

/**
 * Room art is hand-drawn line work: keep full-resolution chroma (4:4:4) so
 * coloured outlines do not smear, at the cost of a larger file than 4:2:0.
 */
function jpegOptions(quality) {
  return { quality, mozjpeg: true, chromaSubsampling: '4:4:4' };
}

/**
 * Quality for opaque room backgrounds re-encoded as JPEG. The kitchen at
 * 1920x1080: PNG 4.85MB, JPEG q92 4:4:4 ~1MB. GPU cost is identical either way
 * (width x height x 4), so this is purely download — ~4MB less per room entered
 * on a phone.
 */
const ROOM_JPEG_QUALITY = 92;

/**
 * Source fingerprints of every JPEG and WebP the optimiser writes, committed so that a
 * JPEG is only re-encoded when its source art (or the encoder settings) change.
 *
 * Lossy encoding is not bit-identical across platforms: the same sharp version
 * writes a slightly different mozjpeg file on Windows than on Linux or macOS
 * (a few colour levels on a fraction of a percent of pixels — invisible, but
 * new bytes). Without this, every run on a different machine rewrote all the
 * room backgrounds and their @half siblings. PNG output is lossless and
 * reproducible, so it does not need this. tests/jpegSourceManifest.test.ts
 * fails if an entry is missing or its source has changed without a re-run.
 */
const JPEG_MANIFEST_PATH = path.join(__dirname, 'jpeg-source-manifest.json');
const jpegManifest = fs.existsSync(JPEG_MANIFEST_PATH)
  ? JSON.parse(fs.readFileSync(JPEG_MANIFEST_PATH, 'utf8'))
  : {};

/** Manifest key: the output's path under assets-optimized, with forward slashes. */
function jpegManifestKey(outputPath) {
  return path.relative(OPTIMIZED_DIR, outputPath).split(path.sep).join('/');
}

function sha256File(filePath) {
  return createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

/** Write the manifest sorted, dropping entries whose JPEG no longer exists. */
function saveJpegManifest() {
  const kept = {};
  for (const key of Object.keys(jpegManifest).sort()) {
    if (fs.existsSync(path.join(OPTIMIZED_DIR, key))) kept[key] = jpegManifest[key];
  }
  fs.writeFileSync(JPEG_MANIFEST_PATH, JSON.stringify(kept, null, 2) + '\n');
}

async function optimizeImageDir(
  dirName,
  { size, quality, compressionLevel = 4, label, halfVariant = false, opaqueAsJpeg = false }
) {
  console.log(`${label}`);

  const srcDir = path.join(ASSETS_DIR, dirName);
  if (!fs.existsSync(srcDir)) {
    console.log(`  ℹ️  No ${dirName} directory found, skipping...\n`);
    return;
  }

  const allFiles = getAllFiles(srcDir);
  let optimized = 0;

  for (const inputPath of allFiles) {
    const file = path.basename(inputPath);
    if (!file.match(/\.(png|jpe?g)$/i)) continue;

    // Keep JPEGs as JPEGs. Re-encoding a photographic background as PNG makes it
    // several times LARGER to download (mums_kitchen.jpeg: 85KB -> 566KB) for no
    // GPU saving, since decoded texture cost is width x height x 4 either way.
    const isJpeg = /\.jpe?g$/i.test(file);
    const relativePath = path.relative(srcDir, inputPath);
    const pngOutputPath = normalizePathCase(path.join(OPTIMIZED_DIR, dirName, relativePath));

    // An opaque PNG gains nothing from PNG's alpha channel and pays for it in
    // download: a 1920x1080 room is ~4-5MB as PNG and ~1MB as JPEG. Artists
    // still drop PNGs into public/assets; only the optimised copy changes type,
    // so a map references `name.jpg`. Transparent layers stay PNG.
    const toJpeg = opaqueAsJpeg && !isJpeg && (await sharp(inputPath).stats()).isOpaque;
    const outputPath = toJpeg ? pngOutputPath.replace(/\.png$/i, '.jpg') : pngOutputPath;
    const staleSibling = toJpeg ? pngOutputPath : pngOutputPath.replace(/\.png$/i, '.jpg');
    if (opaqueAsJpeg && !isJpeg && staleSibling !== outputPath) {
      // The art changed opacity since the last run: drop the other format's copy.
      deleteIfExists(staleSibling);
      deleteIfExists(staleSibling.replace(/(\.[^.]+)$/, `${HALF_SUFFIX}$1`));
    }

    const outputDir = path.dirname(outputPath);
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const originalSize = fs.statSync(inputPath).size;
    const displayPath = relativePath.includes(path.sep) ? relativePath : file;

    // JPEG output: skip the encode when the source and settings are unchanged
    // and the files are already there — see JPEG_MANIFEST_PATH for why.
    const jpegOutput = toJpeg || isJpeg;
    const manifestKey = jpegOutput ? jpegManifestKey(outputPath) : null;
    const jpegSettings = jpegOutput
      ? JSON.stringify({
          size,
          jpeg: toJpeg ? jpegOptions(ROOM_JPEG_QUALITY) : { quality, mozjpeg: true },
          half: halfVariant ? jpegOptions(toJpeg ? ROOM_JPEG_QUALITY : quality) : null,
        })
      : null;
    const sourceHash = jpegOutput ? sha256File(inputPath) : null;
    if (jpegOutput) {
      const entry = jpegManifest[manifestKey];
      const halfPath = outputPath.replace(/(\.[^.]+)$/, `${HALF_SUFFIX}$1`);
      if (
        entry?.source === sourceHash &&
        entry?.settings === jpegSettings &&
        fs.existsSync(outputPath) &&
        (!halfVariant || fs.existsSync(halfPath))
      ) {
        console.log(`  ⏭️  ${displayPath}: unchanged, keeping the existing JPEG`);
        continue;
      }
    }

    deleteIfExists(outputPath);

    const pipeline = sharp(inputPath).resize(size, size, {
      fit: 'inside',
      withoutEnlargement: true,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    });

    await (toJpeg
      ? pipeline.jpeg(jpegOptions(ROOM_JPEG_QUALITY))
      : isJpeg
        ? pipeline.jpeg({ quality, mozjpeg: true })
        : pipeline.png({ palette: false, quality, compressionLevel })
    ).toFile(outputPath);

    // If the source was already small enough that re-encoding gained nothing,
    // keep the original bytes. Re-encoding an already-compressed image costs
    // download size without reducing the decoded texture, which is the thing
    // this whole pass exists to shrink. (Not across a format change — the
    // original bytes would be a PNG behind a .jpg name.)
    if (!toJpeg && fs.statSync(outputPath).size >= originalSize) {
      fs.copyFileSync(inputPath, outputPath);
    }

    if (halfVariant) {
      await writeHalfVariant(outputPath, { quality: toJpeg ? ROOM_JPEG_QUALITY : quality, compressionLevel });
    }

    if (jpegOutput) jpegManifest[manifestKey] = { source: sourceHash, settings: jpegSettings };

    const optimizedSize = fs.statSync(outputPath).size;
    const savings = ((1 - optimizedSize / originalSize) * 100).toFixed(1);
    console.log(`  ✅ ${displayPath}: ${(originalSize / 1024).toFixed(1)}KB → ${(optimizedSize / 1024).toFixed(1)}KB (saved ${savings}%)`);
    optimized++;
  }

  console.log(`\n  Optimised ${optimized} file(s) in ${dirName}\n`);
}

async function main() {
  try {
    createDirectories();
    await optimizeTiles();
    await optimizeFarming();
    await optimizeHerbs();
    await optimizeNPCs();
    await optimizeAnimations();
    await optimizeCutscenes();
    await optimizeSkiingGame();
    await optimizeTestOfAgility();
    await optimizeWitchHut();
    await optimizeCooking();
    await optimizeCauldron();
    await optimizeUI();
    await optimizeItems();
    await optimizeIcons();
    await optimizeLights();
    await optimizeSeasonal();

    // Directories that had no optimiser at all — every reference to them in
    // assets.ts pointed at the full-resolution source. See optimizeImageDir().
    // The player's own sprites — the most frequently rendered art in the game,
    // and previously served straight from source at 2064x2064 (17MB of GPU
    // memory each, 642MB for character1 alone).
    await optimizeImageDir('character1/base', {
      size: SPRITE_SIZE,
      quality: SHOWCASE_QUALITY,
      label: '🚶 Optimising player character sprites (character1)...',
      halfVariant: true,
    });
    await optimizeImageDir('character1/variations', {
      size: SPRITE_SIZE,
      quality: SHOWCASE_QUALITY,
      label: '👕 Optimising player sprite variations...',
      halfVariant: true,
    });
    await optimizeImageDir('character2/base', {
      size: SPRITE_SIZE,
      quality: SHOWCASE_QUALITY,
      label: '🚶 Optimising player character sprites (character2)...',
      halfVariant: true,
    });
    await optimizeImageDir('character2/outfits/polka_dress', {
      size: SPRITE_SIZE,
      quality: SHOWCASE_QUALITY,
      label: '👗 Optimising costume sprites (character2 polka dot dress)...',
      halfVariant: true,
    });
    await optimizeImageDir('character1/fairy', {
      size: SPRITE_SIZE,
      quality: SHOWCASE_QUALITY,
      label: '🧚 Optimising fairy spell sprites...',
      halfVariant: true,
    });
    // optimizeAnimations() above only matches .gif; the stream/ frames are PNGs
    // and so were never processed.
    await optimizeImageDir('animations', {
      size: 512,
      quality: HIGH_QUALITY,
      compressionLevel: 6,
      label: '🌊 Optimising animation PNG frames...',
    });
    await optimizeImageDir('dialogue', {
      size: 512,
      quality: HIGH_QUALITY,
      compressionLevel: 6,
      label: '💬 Optimising dialogue frames...',
    });
    await optimizeImageDir('rooms', {
      size: ROOM_SIZE,
      quality: SHOP_QUALITY,
      compressionLevel: 3,
      label: '🏠 Optimising room background images...',
      opaqueAsJpeg: true,
      halfVariant: true,
    });
    saveJpegManifest();

    // Final validation - check and fix any 8-bit colormap PNGs
    await validateAndFixColormapPNGs();

    console.log('✨ Asset optimization complete!');
    console.log(`📁 Optimized assets saved to: ${OPTIMIZED_DIR}`);
  } catch (error) {
    console.error('❌ Error during optimization:', error);
    process.exit(1);
  }
}

main();
