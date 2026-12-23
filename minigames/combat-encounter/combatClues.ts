/**
 * How much a fight gives away, by how deep in the mines it is.
 *
 * Near the top you are shown what is coming and which button beats it. One clue
 * goes at each step down, until only the description is left. The description
 * always stays: without it a round would be a guess rather than a puzzle.
 */
import { BEATS, type CombatMove } from './combatTypes';

export interface CombatClues {
  /** Ring round the button that beats the enemy's move. */
  counterButton: boolean;
  /** Symbol of the enemy's move, over its head and beside the words. */
  moveSymbol: boolean;
  /** Glow round the enemy in the colour of its move. */
  moveColour: boolean;
}

/** The first level where each clue is missing. */
export const CLUE_GONE_FROM: Record<keyof CombatClues, number> = {
  counterButton: 5,
  moveSymbol: 10,
  moveColour: 20,
};

/** @param mineLevel 0 anywhere outside the mines, which keeps every clue. */
export const cluesAtLevel = (mineLevel: number): CombatClues => ({
  counterButton: mineLevel < CLUE_GONE_FROM.counterButton,
  moveSymbol: mineLevel < CLUE_GONE_FROM.moveSymbol,
  moveColour: mineLevel < CLUE_GONE_FROM.moveColour,
});

/** Once there is no symbol the words have to be read, so allow time for that. */
export const READING_TIME_MS = 3500;

export const timeToChoose = (clues: CombatClues, usualMs: number): number =>
  clues.moveSymbol ? usualMs : Math.max(usualMs, READING_TIME_MS);

const label = (move: CombatMove) => move.charAt(0).toUpperCase() + move.slice(1);

/** Shown before a fight that no longer points at the right button. */
export const RULES_REMINDER = (['block', 'strike', 'dodge'] as const)
  .map((move) => `${label(move)} beats ${label(BEATS[move])}`)
  .join('  ·  ');
