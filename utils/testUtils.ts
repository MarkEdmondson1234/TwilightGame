// This file can be used for test utilities.

// FIX: Added and exported the 'runSelfTests' function to resolve the import error in App.tsx.
// This function performs basic sanity checks as suggested by its usage context.
import { TILE_LEGEND } from '../constants';
import { TileType, isTileSolid } from '../types';
import { COLOR_SCHEMES } from '../maps/colorSchemes';
import { GRID_CODES, parseGrid, gridToString } from '../maps/gridParser';
import { debugLog } from './debugLog';

export function runSelfTests(): void {
  debugLog('Sanity Check', 'Running startup sanity checks...');

  // === Constants Validation ===
  validateTileLegend();
  validateColorSchemes();
  validateGridCodes();

  // Cross-map and spawn checks live in tests/mapValidation.test.ts.
  validateGridParser();

  // === Farm System Validation ===
  validateFarmSystem();

  // === Inventory System Validation ===
  validateInventorySystem();

  debugLog('Sanity Check', '✓ All sanity checks complete.');
}

/**
 * Validate TileType enum matches TILE_LEGEND
 * Ensures all TileType enum values have corresponding TILE_LEGEND entries
 */
function validateTileLegend(): void {
  const tileTypeNames = Object.keys(TileType).filter((key) => isNaN(Number(key)));
  const legendKeys = Object.keys(TILE_LEGEND).map((key) => parseInt(key, 10));

  // Check that all enum values have TILE_LEGEND entries
  const missingInLegend: string[] = [];
  for (const name of tileTypeNames) {
    const enumValue = TileType[name as keyof typeof TileType];
    if (TILE_LEGEND[enumValue] === undefined) {
      missingInLegend.push(`${name} (${enumValue})`);
    }
  }

  if (missingInLegend.length > 0) {
    console.error(
      `[Sanity Check] ❌ CRITICAL: TileType enum values missing from TILE_LEGEND:`,
      missingInLegend
    );
  }

  // Check for extra TILE_LEGEND keys not in enum
  const validEnumValues = new Set(
    tileTypeNames.map((name) => TileType[name as keyof typeof TileType])
  );
  const extraKeys = legendKeys.filter((key) => !validEnumValues.has(key));

  if (extraKeys.length > 0) {
    console.error(
      `[Sanity Check] ❌ CRITICAL: TILE_LEGEND has keys not in TileType enum:`,
      extraKeys
    );
  }

  // Verify count matches
  if (tileTypeNames.length !== legendKeys.length) {
    console.error(
      `[Sanity Check] ❌ Count mismatch: TileType has ${tileTypeNames.length} members, TILE_LEGEND has ${legendKeys.length} entries`
    );
  }

  // All checks passed
  if (missingInLegend.length === 0 && extraKeys.length === 0) {
    debugLog('Sanity Check', `✓ TILE_LEGEND validated: ${tileTypeNames.length} tile types`);
  }
}

/**
 * Validate all color schemes have required properties
 */
function validateColorSchemes(): void {
  const requiredColors = [
    'grass',
    'rock',
    'water',
    'path',
    'floor',
    'wall',
    'carpet',
    'door',
    'special',
    'furniture',
    'mushroom',
    'background',
  ];

  for (const [name, scheme] of Object.entries(COLOR_SCHEMES)) {
    for (const color of requiredColors) {
      if (!scheme.colors[color as keyof typeof scheme.colors]) {
        console.error(`[Sanity Check] Color scheme "${name}" missing required color: ${color}`);
      }
    }
  }
}

/**
 * Validate GRID_CODES entries all name a real TileType.
 *
 * Deliberately does NOT check the reverse (every TileType having a code):
 * 37 of 125 types are uncoded by design — runtime farm-soil states, procedural
 * cave/lava pieces, placed-furniture parts and composite buildings never appear
 * in an authored grid, and a few (FROST_FLOWER) use map-specific codes. Warning
 * about that fired on every startup and printed raw enum numbers.
 *
 * What IS a bug: a typo in a code's value (e.g. `TileType.FROST_FLOWER` spelled
 * slightly differently in gridParser.ts than in types.ts) silently maps a grid
 * character to `undefined`, and every tile drawn with it renders as an
 * untextured box. Catching that here names the offending character.
 */
function validateGridCodes(): void {
  const undefinedCodes = Object.entries(GRID_CODES).filter(
    ([, type]) => type === undefined
  );

  if (undefinedCodes.length > 0) {
    console.error(
      `[Sanity Check] GRID_CODES characters map to undefined TileTypes ` +
        `(typo in gridParser.ts?): ${undefinedCodes.map(([code]) => `'${code}'`).join(', ')}`
    );
  }
}

/**
 * Validate grid parser round-trip consistency
 */
function validateGridParser(): void {
  // Test round-trip with a simple grid
  const testGrid = `###
#F#
###`;

  const parsed = parseGrid(testGrid);
  const stringified = gridToString(parsed);
  const reparsed = parseGrid(stringified);

  // Check dimensions match
  if (parsed.length !== reparsed.length || parsed[0].length !== reparsed[0].length) {
    console.error(`[Sanity Check] Grid parser round-trip failed: dimensions don't match`);
  }

  // Check content matches
  for (let y = 0; y < parsed.length; y++) {
    for (let x = 0; x < parsed[y].length; x++) {
      if (parsed[y][x] !== reparsed[y][x]) {
        console.error(`[Sanity Check] Grid parser round-trip failed at (${x}, ${y})`);
      }
    }
  }
}

/**
 * Validate farm system integrity
 */
function validateFarmSystem(): void {
  // Import farm-related items dynamically to avoid circular dependencies
  const farmTileTypes = [
    TileType.SOIL_FALLOW,
    TileType.SOIL_TILLED,
    TileType.SOIL_PLANTED,
    TileType.SOIL_WATERED,
    TileType.SOIL_READY,
    TileType.SOIL_WILTING,
    TileType.SOIL_DEAD,
  ];

  // Check that all farm tile types have entries in TILE_LEGEND
  for (const tileType of farmTileTypes) {
    if (!TILE_LEGEND[tileType]) {
      console.error(
        `[Sanity Check] Farm tile type ${TileType[tileType]} (${tileType}) missing from TILE_LEGEND`
      );
    } else {
      // Verify farm tiles are not solid (should be walkable)
      if (isTileSolid(TILE_LEGEND[tileType].collisionType)) {
        console.error(
          `[Sanity Check] Farm tile ${TileType[tileType]} is marked as solid but should be walkable`
        );
      }
    }
  }

  // Verify farm tile types are sequential and in correct range
  const firstFarmTile = TileType.SOIL_FALLOW;
  const lastFarmTile = TileType.SOIL_DEAD;

  if (lastFarmTile - firstFarmTile !== 6) {
    console.warn(
      `[Sanity Check] Farm tile types are not sequential (expected 7 tiles, got ${lastFarmTile - firstFarmTile + 1})`
    );
  }

  debugLog('Sanity Check', `Farm system: ${farmTileTypes.length} tile types validated`);
}

/**
 * Validate inventory system integrity
 */
function validateInventorySystem(): void {
  // Dynamic import to avoid circular dependencies
  import('../data/items').then(({ ITEMS, getItem, getSeedForCrop, getCropItemId }) => {
    import('../data/crops').then(({ CROPS }) => {
      // Validate that all crops have corresponding seed and crop items
      for (const cropId of Object.keys(CROPS)) {
        const seedItem = getSeedForCrop(cropId);
        if (!seedItem) {
          console.error(`[Sanity Check] Crop "${cropId}" has no corresponding seed item`);
        }

        // Skip crop item check for decorative crops (harvestYield: 0)
        const cropDef = CROPS[cropId];
        if (cropDef.harvestYield > 0) {
          const cropItemId = getCropItemId(cropId);
          const cropItem = getItem(cropItemId);
          if (!cropItem) {
            console.error(
              `[Sanity Check] Crop "${cropId}" has no corresponding crop item (expected "${cropItemId}")`
            );
          }
        }
      }

      // Validate that all seed items reference valid crops
      for (const [itemId, item] of Object.entries(ITEMS)) {
        if (item.category === 'seed' && item.cropId) {
          const crop = CROPS[item.cropId];
          if (!crop) {
            console.error(
              `[Sanity Check] Seed item "${itemId}" references non-existent crop "${item.cropId}"`
            );
          }
        }
      }

      debugLog('Sanity Check', `Inventory system: ${Object.keys(ITEMS).length} items validated`);
    });
  });
}
