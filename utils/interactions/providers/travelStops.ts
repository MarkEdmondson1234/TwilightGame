/**
 * Riding the mine lift, and travelling by waystone. Reach is measured to the
 * thing itself, because the pictures are three tiles tall.
 */
import type { AvailableInteraction, InteractionContext, ProviderResult } from '../types';
import { mineLift } from '../../mineLift';
import { waystone } from '../../waystone';

const STOPS = [
  { travel: mineLift, label: 'Use the Lift', icon: '🔔', color: '#a0703c' },
  { travel: waystone, label: 'Touch the Waystone', icon: '🌀', color: '#4f9f86' },
];

export function travelStopsProvider(ctx: InteractionContext): ProviderResult {
  const { position, playerPosition, currentMapId } = ctx;
  if (!playerPosition) return { interactions: [] };
  const interactions: AvailableInteraction[] = STOPS.filter(
    ({ travel }) =>
      travel.isAt(position, currentMapId) && travel.isInReach(playerPosition, currentMapId)
  ).map(({ travel, label, icon, color }) => ({
    type: 'use_travel_stop',
    label,
    icon,
    color,
    execute: () => travel.open(),
  }));
  return { interactions, exclusive: interactions.length > 0 };
}
