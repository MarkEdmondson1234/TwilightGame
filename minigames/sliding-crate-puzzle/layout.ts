/**
 * Where the crate puzzle's board and arrow buttons go, for any screen.
 *
 * The board must always be wholly visible and never under the arrows. Reserving
 * a fixed 200px strip below the board left nothing for it on a phone held
 * sideways: at 568x260 the player started off the bottom of the screen. So the
 * arrows go below or beside the board, whichever leaves room for bigger cells.
 */

import { getTouchLayoutTier } from '../../utils/touchLayout';

export interface CrateLayout {
  cellSize: number;
  /** Where the arrow buttons sit; 'none' on a keyboard. */
  dpad: 'none' | 'below' | 'beside';
  /** Diameter of one arrow button. */
  dpadButton: number;
  /** Space around the arrow buttons. */
  dpadMargin: number;
  headerHeight: number;
  /** Width of the instructions when they sit to the left of the board (dpad 'beside'). */
  panelWidth: number;
}

const MIN_CELL_SIZE = 16;
const MAX_CELL_SIZE = 120;
export const DPAD_GAP = 4;
/** Instructions and their row of buttons, when stacked above the board. */
export const PANEL_HEIGHT = 124;

/** Height and width of the three-by-three arrow pad, margins included. */
export function dpadFootprint({ dpadButton, dpadMargin }: CrateLayout): number {
  return dpadButton * 3 + DPAD_GAP * 2 + dpadMargin * 2;
}

export function getCrateLayout(
  viewport: { width: number; height: number },
  grid: { width: number; height: number },
  { touch, practice }: { touch: boolean; practice: boolean }
): CrateLayout {
  const tier = getTouchLayoutTier(viewport.height);
  const compact = touch && tier !== 'regular';
  const margin = compact ? 16 : 64;
  const base = {
    dpadButton: compact && tier === 'tiny' ? 48 : 56,
    dpadMargin: compact ? 12 : 24,
    headerHeight: compact ? 44 : 76,
    panelWidth: practice ? (compact ? 176 : 240) : 0,
  };

  const layoutFor = (dpad: CrateLayout['dpad']): CrateLayout => {
    const layout = { ...base, dpad, cellSize: 0 };
    const pad = dpadFootprint(layout);
    const width = viewport.width - margin - (dpad === 'beside' ? pad + base.panelWidth : 0);
    const height =
      viewport.height -
      base.headerHeight -
      margin -
      (practice && dpad !== 'beside' ? PANEL_HEIGHT : 0) -
      (dpad === 'below' ? pad : 0);
    const fit = Math.floor(Math.min(width / grid.width, height / grid.height));
    return { ...layout, cellSize: Math.max(MIN_CELL_SIZE, Math.min(MAX_CELL_SIZE, fit)) };
  };

  if (!touch) return layoutFor('none');
  const below = layoutFor('below');
  const beside = layoutFor('beside');
  return beside.cellSize >= below.cellSize ? beside : below;
}
