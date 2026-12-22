/** @vitest-environment node */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { CharacterCustomization } from '../GameState';
import { allOutfitIds, DEFAULT_OUTFIT } from '../utils/characterOutfits';
import { getSplashResume } from '../utils/splashResume';
import { Season } from '../utils/TimeManager';

const time = { season: Season.SPRING, day: 6 };
const character = (fields: object) => fields as CharacterCustomization;

describe('getSplashResume', () => {
  it('offers nothing to continue before a character exists', () => {
    expect(getSplashResume(null, time)).toBeNull();
  });

  it('says who and when, and copes with a save that has no name', () => {
    expect(getSplashResume(character({ name: 'Sanne' }), time)?.detail).toBe(
      'Sanne · Spring, day 6'
    );
    expect(getSplashResume(character({ name: ' ' }), time)?.detail).toBe('Spring, day 6');
  });

  it('points at a portrait that exists for every character and costume', () => {
    const missing = ['character1', 'character2']
      .flatMap((characterId) =>
        [DEFAULT_OUTFIT, ...allOutfitIds()].map(
          (outfit) => getSplashResume(character({ characterId, outfit }), time)!.portrait
        )
      )
      .filter((url) => !existsSync(resolve('public', url.replace('/TwilightGame/', ''))));
    expect(missing, 'Run `npm run optimize-assets`').toEqual([]);
  });
});
