/** Going into a lava level's Lava Leap stage by its cave mouth, rather than by asking Cinder. */
import type { AvailableInteraction, InteractionContext } from '../types';
import { enterLeapCave, isLeapCaveAt, isLeapCaveInReach } from '../../lavaProgress';

export function leapCaveProvider(ctx: InteractionContext): AvailableInteraction[] {
  const { position, playerPosition, currentMapId } = ctx;
  if (!playerPosition || !isLeapCaveAt(position, currentMapId)) return [];
  if (!isLeapCaveInReach(playerPosition, currentMapId)) return [];
  return [
    {
      type: 'enter_leap_cave',
      label: 'Enter the Crystal Cave',
      icon: '💎',
      color: '#9fe9ff',
      execute: enterLeapCave,
    },
  ];
}
