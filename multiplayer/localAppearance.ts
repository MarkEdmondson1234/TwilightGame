/**
 * How the local player looks to everyone else.
 *
 * Choosing a character is optional. A game without one draws the default sprite,
 * so it looks normal to its player, and presence must fall back the same way.
 * It used to publish nothing instead: that player saw everybody, nobody saw
 * them, and no error said why.
 */

import type { CharacterCustomization } from '../GameState';
import { DEFAULT_CHARACTER } from '../utils/characterSprites';
import type { LocalPresenceState } from './types';

/** What others call a player who never chose a name. Chat uses the same word. */
export const UNNAMED_PLAYER = 'Traveller';

export function getLocalAppearance(
  character: CharacterCustomization | null
): Pick<LocalPresenceState, 'name' | 'characterId' | 'outfit'> {
  return {
    name: character?.name || UNNAMED_PLAYER,
    characterId: character?.characterId || DEFAULT_CHARACTER.characterId || 'character1',
    outfit: character?.outfit,
  };
}
