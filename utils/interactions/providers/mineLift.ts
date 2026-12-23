/** Riding the mine lift. Reach is measured to the lift, whose picture is three tiles tall. */
import type { AvailableInteraction, InteractionContext } from '../types';
import { isLiftAt, isLiftInReach, openLift } from '../../mineLift';

export function mineLiftProvider(ctx: InteractionContext): AvailableInteraction[] {
  const { position, playerPosition, currentMapId } = ctx;
  if (!playerPosition || !isLiftAt(position, currentMapId)) return [];
  if (!isLiftInReach(playerPosition, currentMapId)) return [];
  return [
    {
      type: 'use_mine_lift',
      label: 'Use the Lift',
      icon: '🔔',
      color: '#a0703c',
      execute: openLift,
    },
  ];
}
