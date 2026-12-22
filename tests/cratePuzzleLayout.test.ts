/**
 * The crate puzzle fits every screen it is played on.
 *
 * On a small phone held sideways the board ran off the bottom — with the player
 * on the hidden part — and the arrow buttons covered the board and the Hint
 * button. Nothing threw; the puzzle just could not be played.
 */
/** @vitest-environment node */
import { describe, expect, it } from 'vitest';
import {
  dpadFootprint,
  getCrateLayout,
  PANEL_HEIGHT,
} from '../minigames/sliding-crate-puzzle/layout';
import { CRATE_LEVELS, CRATE_PRACTICE_LEVEL } from '../minigames/sliding-crate-puzzle/levels';

const SCREENS: Array<[string, number, number]> = [
  ['small iPhone in Chrome, sideways', 568, 260],
  ['small iPhone, sideways', 568, 320],
  ['small iPhone, upright', 320, 568],
  ['iPhone, sideways', 844, 390],
  ['iPhone, upright', 390, 844],
  ['iPad, sideways', 1024, 768],
  ['iPad, upright', 768, 1024],
];

/** Below this a crate is too small to make out. */
const MIN_READABLE_CELL = 20;

describe('crate puzzle layout', () => {
  it('shows the whole board, clear of the arrows and instructions', () => {
    const problems: string[] = [];
    for (const [name, width, height] of SCREENS) {
      for (const practice of [false, true]) {
        const level = practice ? CRATE_PRACTICE_LEVEL : CRATE_LEVELS[0];
        const layout = getCrateLayout({ width, height }, level, { touch: true, practice });
        const pad = dpadFootprint(layout);
        const beside = layout.dpad === 'beside';
        const usedWidth = level.width * layout.cellSize + (beside ? pad + layout.panelWidth : 0);
        const usedHeight =
          layout.headerHeight +
          level.height * layout.cellSize +
          (beside ? 0 : pad + (practice ? PANEL_HEIGHT : 0));
        const label = `${name}, ${practice ? 'Crate Trail' : 'Test of Wits'}`;
        if (usedWidth > width) problems.push(`${label}: ${usedWidth}px wide on ${width}px`);
        if (usedHeight > height) problems.push(`${label}: ${usedHeight}px tall on ${height}px`);
        if (layout.headerHeight + pad > height) problems.push(`${label}: arrows do not fit`);
        if (layout.cellSize < MIN_READABLE_CELL)
          problems.push(`${label}: cells only ${layout.cellSize}px`);
        if (layout.dpadButton < 44) problems.push(`${label}: arrows under 44px`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('draws no arrows on a keyboard', () => {
    const layout = getCrateLayout({ width: 1440, height: 900 }, CRATE_LEVELS[0], {
      touch: false,
      practice: false,
    });
    expect(layout.dpad).toBe('none');
  });
});
