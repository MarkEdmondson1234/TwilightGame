/** @vitest-environment node */
/**
 * The quest, activity and village-news cards (`.activity-invitation`) sit
 * top-right, above the HUD but below the touch controls. Their height has to
 * end above the chat, emote and satchel column in the bottom-right corner, or
 * the chat button paints over the story being read (issue #157: "the popups
 * have the chat button on top obscuring the news").
 *
 * The card is CSS and the controls are TypeScript, so this ties the two together.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  TOUCH_COMPACT_MAX_HEIGHT_PX,
  TOUCH_TINY_MAX_HEIGHT_PX,
  getTouchLayout,
  rightClusterFootprint,
} from '../utils/touchLayout';

const css = readFileSync(resolve(__dirname, '../components/ActivityInvitation.css'), 'utf8');

describe('guidance card clearance', () => {
  it('ends above the bottom-right touch controls on regular and compact screens', () => {
    const match = css.match(/--guidance-bottom-clearance:\s*(\d+)px/);
    expect(match, 'ActivityInvitation.css must define --guidance-bottom-clearance').toBeTruthy();
    const regularClearance = Number(match![1]);
    const regularFootprint = rightClusterFootprint(getTouchLayout(768)).height;
    expect(
      regularClearance,
      `--guidance-bottom-clearance (${regularClearance}px) must be at least the regular ` +
        `column's height (${regularFootprint}px) — raise it in ActivityInvitation.css`
    ).toBeGreaterThanOrEqual(regularFootprint);

    const compactRule = `@media (max-height: ${TOUCH_COMPACT_MAX_HEIGHT_PX - 1}px) and (pointer: coarse)`;
    const compactStart = css.indexOf(compactRule);
    expect(
      compactStart,
      `missing compact-screen clearance block (${compactRule})`
    ).toBeGreaterThanOrEqual(0);
    const compactMatch = css.slice(compactStart).match(/--guidance-bottom-clearance:\s*(\d+)px/);
    expect(compactMatch, 'compact block must lower --guidance-bottom-clearance').toBeTruthy();
    const compactClearance = Number(compactMatch![1]);
    const compactFootprint = rightClusterFootprint(getTouchLayout(390)).height;
    expect(compactClearance).toBeGreaterThanOrEqual(compactFootprint);
    expect(compactClearance).toBeLessThan(regularClearance);
  });

  it('drops below the satchel only on tiny screens, where the open card rises over the controls', () => {
    const tinyStart = css.indexOf('@media (max-height: 339px) and (pointer: coarse)');
    expect(tinyStart, 'the tiny-screen block is missing').toBeGreaterThanOrEqual(0);
    // 339 is TOUCH_TINY_MAX_HEIGHT_PX - 1: the tier where Z_QUEST_GUIDANCE_RAISED applies.
    expect(TOUCH_TINY_MAX_HEIGHT_PX - 1).toBe(339);
    const satchelHeight = rightClusterFootprint(getTouchLayout(390)).height;
    const low = [...css.matchAll(/--guidance-bottom-clearance:\s*(\d+)px/g)].filter(
      (m) => Number(m[1]) < satchelHeight
    );
    for (const m of low) {
      expect(
        m.index!,
        'a clearance smaller than the satchel outside the tiny block hides the card under the satchel'
      ).toBeGreaterThan(tinyStart);
    }
  });

  it('uses the clearance in every max-height the card is given', () => {
    const maxHeights = [...css.matchAll(/^\s*max-height:\s*([^;]+);/gm)].map((m) => m[1]);
    expect(maxHeights.length).toBeGreaterThan(0);
    const bypassing = maxHeights.filter((v) => !v.includes('var(--guidance-bottom-clearance)'));
    expect(bypassing, 'a max-height that ignores the controls lets them cover the card').toEqual(
      []
    );
  });
});
