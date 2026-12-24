/** Which brambles this player has cleared and which wolves they have beaten in the forest today. */
import { isForest } from '../maps/forest/stretches';
import { TileType, type MapDefinition } from '../types';
import { DayProgress } from './dayProgress';

export const forestDay = new DayProgress({
  key: 'twilight_forest_day',
  isHere: isForest,
  ground: TileType.GRASS,
});

export const applyForestProgress = (map: MapDefinition): MapDefinition => forestDay.apply(map);
