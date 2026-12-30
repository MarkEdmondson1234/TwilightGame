/**
 * Z-Index System - Single Source of Truth for UI layering
 *
 * This file defines all z-index values used in the game.
 * When adding new UI components, reference these constants.
 *
 * Layer Ranges:
 * ─────────────────────────────────────────────────────────
 *   0-99     Game World (tiles, sprites, player)
 *   100-199  Parallax Backgrounds (behind game world)
 *   200-299  Foreground Elements (trees in front of player)
 *   300-399  Weather & Atmospheric Effects
 *   400-499  Game Overlays (radial menu, action prompts)
 *   500-599  Debug Overlays (tile info, collision boxes)
 *   1000-1099 HUD (wallet, time, inventory bag)
 *   1100-1199 Debug Panels (F3 panel - above HUD)
 *   2000-2099 Modals & Dialogues (above everything)
 *   3000+     Critical Overlays (loading, errors)
 * ─────────────────────────────────────────────────────────
 */

// =============================================================================
// GAME WORLD LAYERS (0-299)
// =============================================================================

/** Base layer below tiles (grass bases under trees) */
export const Z_TILE_BASE = -1;

/** Base tile layer (grass, floor, water) */
export const Z_TILE_BACKGROUND = 0;

/** Base tile sprite layer (e.g., mine_floor under cave rock/mushroom — above flat color, below tile sprite) */
export const Z_TILE_BASE_SPRITE = 0.5;

/**
 * Farm soil underlay (tilled/tilled_wet) painted beneath a crop sprite.
 *
 * Must sit above Z_TILE_BASE_SPRITE so a map's ground texture (e.g. the village
 * TilingSprite) does not paint over the soil, and strictly below Z_TILE_SPRITES so it
 * never covers the crop growing on it. Sharing Z_TILE_SPRITES with the crop left the
 * two tied, and PixiJS breaks a zIndex tie by insertion order — planting on an
 * already-tilled tile adds the soil after the crop sprite, which hid seedlings entirely.
 */
export const Z_FARM_SOIL = 0.75;

/** Tile sprites (stepping stones, furniture) */
export const Z_TILE_SPRITES = 1;

/** Mine rock, whose rough edge overlaps the floor beside it (utils/pixi/MineWalls.ts) */
export const Z_MINE_WALLS = 2;

/** Ore and loose rocks, clear of the shadow the walls throw */
export const Z_MINE_ORE = 3;

/** Sky decorations (clouds - above background, below game content) */
export const Z_SKY_DECORATIONS = 5;

/** Shadow layer (shadows beneath sprites, above tiles) */
export const Z_SHADOWS = 10;

/** Ground-level decorations (grass tufts, ferns - above shadows, below furniture) */
export const Z_GROUND_DECORATION = 25;

/** Background sprites (beds, sofas - behind player) - DEPRECATED: use depth sorting */
export const Z_SPRITE_BACKGROUND = 50;

/**
 * Interior room foreground - elements that appear in front of NPCs but behind player
 * Example: Shop counter appears in front of fox shopkeeper, but player walks in front of it
 * Use this z-index for image layers in background-image rooms that need to be between NPCs and player
 */
export const Z_INTERIOR_FOREGROUND = 65;

/** Destination marker for click-to-move (above ground decorations, below player) */
export const Z_DESTINATION_MARKER = 75;

/** Tile hover highlight for click-to-interact (above destination marker, below player) */
export const Z_TILE_HIGHLIGHT = 80;

/**
 * Base z-index for all depth-sorted entities (player, NPCs, sprites)
 * Actual z-index = Z_DEPTH_SORTED_BASE + floor(feetY * 10)
 * This gives sub-tile precision with 10 z-levels per tile row
 * Range: 100-599 (supports maps up to 50 tiles tall)
 */
export const Z_DEPTH_SORTED_BASE = 100;

/** Player character - DEPRECATED: now uses Z_DEPTH_SORTED_BASE + feetY */
export const Z_PLAYER = 100;

/**
 * Player z-index when flying (flying potion effect)
 * Set above maximum depth-sorted entity (100 + 50*10 = 600) but below weather
 * This ensures flying player appears above ALL buildings, trees, and NPCs
 */
export const Z_PLAYER_FLYING = 650;

/** Placed items (food, dropped objects - above player) */
export const Z_PLACED_ITEMS = 150;

/**
 * Surface decorations that must render above all building/tree sprites regardless of Y position.
 * Used for items like wreaths that are placed ON buildings.
 * Above depth-sort max (600) and below Z_PLAYER_FLYING (650).
 */
export const Z_SURFACE_DECORATION = 620;

/**
 * Tile-triggered foreground animations (petals over a sakura, bees, dragonflies)
 * inside the depth-sorted container: above every walking entity and above
 * surface decorations, below a flying player.
 */
export const Z_ANIMATION_FOREGROUND = 640;

/** Foreground sprites (trees, buildings - in front of player) - DEPRECATED: use depth sorting */
export const Z_SPRITE_FOREGROUND = 200;

/**
 * Cloud shadows drifting over the ground. Above every world sprite — a passing
 * cloud shades the player and the trees too — and below the parallax crowns,
 * which frame the screen rather than sit in the world.
 */
export const Z_CLOUD_SHADOWS = 240;

/** Foreground parallax decorations (edge trees that frame the screen) */
export const Z_FOREGROUND_PARALLAX = 250;

// =============================================================================
// PARALLAX LAYERS (reserved: -100 to -1)
// Use negative values so parallax is always behind the game world
// =============================================================================

/** Distant parallax layer (mountains, sky) */
export const Z_PARALLAX_FAR = -100;

/** Mid parallax layer (hills, clouds) */
export const Z_PARALLAX_MID = -50;

/** Near parallax layer (close decorations) */
export const Z_PARALLAX_NEAR = -10;

// =============================================================================
// MAGIC VFX EFFECTS (280-299)
// =============================================================================

/** Magic visual effects (potion effects, spell particles) */
export const Z_VFX_EFFECTS = 280;

/** Screen flash effects (lightning, teleport) - above VFX, below weather */
export const Z_SCREEN_FLASH = 295;

// =============================================================================
// WEATHER & ATMOSPHERIC EFFECTS (300-399)
// =============================================================================

/** Weather tint overlay (day/night, fog) */
export const Z_WEATHER_TINT = 300;

/** Particle effects (rain, snow, leaves) */
export const Z_WEATHER_PARTICLES = 350;

// =============================================================================
// GAME OVERLAYS (400-499)
// =============================================================================

/** Radial menu for interactions */
export const Z_RADIAL_MENU = 400;

/** Camera viewfinder overlay (above weather effects, below HUD) */
export const Z_CAMERA_OVERLAY = 450;

/** Action prompts (E to interact) */
export const Z_ACTION_PROMPTS = 410;

/** Farm action animations */
export const Z_FARM_ACTIONS = 420;

// =============================================================================
// DEBUG OVERLAYS (500-599)
// =============================================================================

/** Debug tile overlay (collision boxes) */
export const Z_DEBUG_TILES = 500;

/** Debug transition markers (above tiles) */
export const Z_DEBUG_TRANSITIONS = 510;

/** Debug click highlight (above transitions) */
export const Z_DEBUG_CLICK = 520;

// =============================================================================
// HUD ELEMENTS (1000-1099)
// =============================================================================

/** Main HUD (wallet, time, location) */
export const Z_HUD = 1000;

/** Inventory bag */
export const Z_INVENTORY = 1000;

/**
 * Quest and activity guidance cards (pinned quest, activity invitation, village
 * news). They are fixed to the screen alongside the HUD, so at Z_ACTION_PROMPTS
 * (410) the wallet, clock and top-right buttons painted over them on a phone
 * (issue #157). Above the HUD, but below the touch controls: the D-pad must stay
 * usable while a card is open.
 */
export const Z_QUEST_GUIDANCE = 1040;

/** Touch controls (mobile) */
export const Z_TOUCH_CONTROLS = 1050;

/**
 * An open guidance card (village news, an expanded activity invitation) on a
 * tiny touch screen (under TOUCH_TINY_MAX_HEIGHT_PX tall). Kept below the
 * controls there, it was 52px tall at 568x260 — unreadable — so while the
 * player is reading it rises over the D-pad and chat button, and "Later"
 * puts them back. Below the emote wheel, spectator panel and action menu.
 */
export const Z_QUEST_GUIDANCE_RAISED = 1057;

/** Multiplayer presence indicator ("2 friends here") — sits with the HUD */
export const Z_PRESENCE_INDICATOR = 1000;

/** Chat panel — beside the touch controls, below the emote picker */
export const Z_CHAT_PANEL = 1055;

/** Emote picker — above the touch controls it is opened from */
export const Z_EMOTE_WHEEL = 1060;

/** Aggregated top-HUD menu sheet and expanded clock popover on compact/tiny touch screens */
export const Z_HUD_MENU_SHEET = 1062;

/**
 * Spectator panel for another player's fight — with the HUD, not with the
 * combat mini-game. A spectator is still walking around, so this must sit at
 * HUD level rather than over the whole screen the way `Z_DIALOGUE` does.
 */
export const Z_BATTLE_SPECTATOR = 1058;

/**
 * The touch action menu (RadialMenu on a touch device) and its tap-to-close
 * backdrop. At Z_RADIAL_MENU (400) it opened underneath the HUD, quick bar,
 * touch controls and chat button (issue #157). It must sit above all of those —
 * the player has just asked for it — but below modals and dialogue (2000+),
 * which it opens from and must not cover.
 */
export const Z_TOUCH_ACTION_MENU_BACKDROP = 1070;
export const Z_TOUCH_ACTION_MENU = 1071;

// =============================================================================
// DEBUG PANELS (1100-1199)
// =============================================================================

/** Debug info panel (F3) - above HUD so it's always visible */
export const Z_DEBUG_PANEL = 1100;

// =============================================================================
// MODALS & DIALOGUES (2000-2099)
// =============================================================================

/** Modal backgrounds (generic) */
export const Z_MODAL = 2000;

/** Inventory modal */
export const Z_INVENTORY_MODAL = 2000;

/** Radial menu rendered inside the inventory modal (must be above Z_INVENTORY_MODAL) */
export const Z_INVENTORY_RADIAL_MENU = 2005;

/** Dialogue boxes */
export const Z_DIALOGUE = 2010;

/** Character creator */
export const Z_CHARACTER_CREATOR = 2020;

/** Help browser (F1) */
export const Z_HELP_BROWSER = 2030;

/** Cooking interface */
export const Z_COOKING = 2040;

/** Brewing interface (cauldron) */
export const Z_BREWING = 2042;

/** Magic Recipe Book */
export const Z_MAGIC_BOOK = 2045;

/** Quest journal */
export const Z_JOURNAL = 2048;

/** Recipe book */
export const Z_RECIPE_BOOK = 2050;

/** Photo album */
export const Z_PHOTO_ALBUM = 2052;

/** Painting easel (freehand drawing) */
export const Z_PAINTING_EASEL = 2055;

/** Mini-game overlays (standard backdrop) */
export const Z_MINI_GAME = 2060;

/** Bookshelf modal */
export const Z_BOOKSHELF_MODAL = 2065;

/** Shop UI */
export const Z_SHOP = 2070;

/** Shop confirmation dialog (above shop) */
export const Z_SHOP_CONFIRM = 2080;

/** Cutscene player */
export const Z_CUTSCENE = 2090;

/** Cutscene subtitles */
export const Z_CUTSCENE_SUBTITLES = 2095;

/** Loading progress bar drawn over a cutscene that is standing in for the loading screen */
export const Z_CUTSCENE_PROGRESS = 2096;

// =============================================================================
// CRITICAL OVERLAYS (3000+)
// =============================================================================

/** Item tooltips (above everything except errors) */
export const Z_TOOLTIP = 3000;

/** Toast notifications */
export const Z_TOAST = 3100;

/** Loading screens */
export const Z_LOADING = 3500;

/** Error overlays */
export const Z_ERROR = 4000;

/** Title/splash screen — sits above absolutely everything, including errors,
 *  since it's rendered as an overlay (not a replacement) so the game can
 *  keep initialising underneath while it's shown. */
export const Z_SPLASH_SCREEN = 4500;

/** "Report a problem" form: opened from Help, which the title screen also shows */
export const Z_REPORT_PROBLEM = 4550;

/** Which-save-to-keep question: has to be answerable from the title screen too */
export const Z_SAVE_CONFLICT = 4600;

/** Full-screen effect overlays (e.g. the Yule celebration blackout) — must cover
 *  every other layer, including the splash screen. */
export const Z_FULL_SCREEN_EFFECT = 9998;

// =============================================================================
// HELPER - Tailwind class generator
// =============================================================================

/**
 * Convert z-index constant to Tailwind class
 * @example zClass(Z_HUD) => "z-[1000]"
 */
export function zClass(zIndex: number): string {
  return `z-[${zIndex}]`;
}

/**
 * Convert z-index constant to inline style
 * @example zStyle(Z_HUD) => { zIndex: 1000 }
 */
export function zStyle(zIndex: number): { zIndex: number } {
  return { zIndex };
}
