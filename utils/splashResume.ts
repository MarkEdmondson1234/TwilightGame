import type { CharacterCustomization } from '../GameState';
import type { GameTime } from './TimeManager';
import { getSpriteDir, resolveOutfit } from './characterOutfits';
import { resolveTextureUrl } from './textureVariants';

/** What the title screen's Continue button shows about the saved game. */
export interface SplashResume {
  /** "Sanne · Spring, day 6". Where they are is already the title. */
  detail: string;
  portrait: string;
}

/** Null for a player with no character yet: they get Play, and the opening scenes. */
export function getSplashResume(
  character: CharacterCustomization | null,
  time: Pick<GameTime, 'season' | 'day'>
): SplashResume | null {
  if (!character) return null;
  const characterId = character.characterId || 'character1';
  const dir = getSpriteDir(characterId, resolveOutfit(characterId, character.outfit));
  const date = `${time.season}, day ${time.day}`;
  const name = character.name?.trim();
  return {
    detail: name ? `${name} · ${date}` : date,
    // The small copy: this is drawn at 48px, and the full sprite is several times the download.
    portrait: resolveTextureUrl(`/TwilightGame/assets-optimized/${dir}/down_0.png`, true),
  };
}
