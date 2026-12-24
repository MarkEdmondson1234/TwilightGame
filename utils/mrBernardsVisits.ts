/**
 * When Mr Bernards, the travelling salesman, is in the village.
 *
 * Two days, then three away. A game day lasts two real hours, so there are twelve
 * in a real one. A cycle that divided into twelve would bring him at the same hours
 * every real day, and a child who plays after school might never once meet him.
 * Five does not, so his hours move round.
 *
 * Worked out from the date alone, so everybody in the village sees him together.
 */
import { TimeManager } from './TimeManager';

export const DAYS_HERE = 2;
export const DAYS_BETWEEN_VISITS = 5;

/** Counts his visits, and so decides what he has brought. */
export const visitNumber = (totalDays = TimeManager.getCurrentTime().totalDays): number =>
  Math.floor(totalDays / DAYS_BETWEEN_VISITS);

export const isMrBernardsHere = (totalDays = TimeManager.getCurrentTime().totalDays): boolean =>
  totalDays % DAYS_BETWEEN_VISITS < DAYS_HERE;
