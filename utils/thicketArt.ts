/** The two pictures the forest's thicket is drawn with in each season. */
import { tileAssets } from '../assets';

export type ThicketSeason = 'spring' | 'summer' | 'autumn' | 'winter';

export const thicketArt = (season: ThicketSeason): { middle: string; edge: string } => ({
  middle: tileAssets[`thicket_${season}`],
  edge: tileAssets[`thicket_edge_${season}`],
});
