/** The mine lift: finding it from where the player stands or clicks, and how far down theirs goes. */
import { MINING } from '../constants';
import { LEVELS_PER_STOP, LIFT_POSITION } from '../maps/mine/lift';
import { TileType } from '../types';
import { eventBus, GameEvent } from './EventBus';
import { MINE_LIFT_KEY } from './localProgress';
import { isMine } from './mineProgress';
import { StopTravel } from './stopTravel';

export const mineLift = new StopTravel({
  key: MINE_LIFT_KEY,
  tile: TileType.MINE_LIFT,
  position: LIFT_POSITION,
  reach: MINING.LIFT_REACH,
  every: LEVELS_PER_STOP,
  isHere: isMine,
  open: () => eventBus.emit(GameEvent.TRAVEL_STOPS_OPENED, { by: 'lift' }),
});
