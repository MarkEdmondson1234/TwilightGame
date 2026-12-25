/** The forest's waystones: finding one from where the player stands or clicks, and how far theirs reach. */
import { FOREST_TRAIL } from '../constants';
import { isForest, STRETCHES_PER_WAYSTONE, WAYSTONE_POSITION } from '../maps/forest/stretches';
import { TileType } from '../types';
import { eventBus, GameEvent } from './EventBus';
import { WAYSTONE_KEY } from './localProgress';
import { StopTravel } from './stopTravel';

export const waystone = new StopTravel({
  key: WAYSTONE_KEY,
  tile: TileType.WAYSTONE,
  position: WAYSTONE_POSITION,
  reach: FOREST_TRAIL.WAYSTONE_REACH,
  every: STRETCHES_PER_WAYSTONE,
  isHere: isForest,
  open: () => eventBus.emit(GameEvent.TRAVEL_STOPS_OPENED, { by: 'waystone' }),
});
