/**
 * Breaking rocks, ore and crystals in the mines.
 *
 * Offered only from within reach, measured to the rock rather than to the
 * click: the top of a giant crystal is a long way from the ground it stands on.
 * From further off a click simply walks over.
 */
import type { AvailableInteraction, InteractionContext } from '../types';
import { isInReach, rockAt, swingAt } from '../../mining';

export function miningProvider(ctx: InteractionContext): AvailableInteraction[] {
  const { position, playerPosition, currentMapId, onFarmAnimation, onShowToast } = ctx;
  const target = rockAt(position, currentMapId);
  if (!target || !playerPosition || !isInReach(playerPosition, target)) return [];
  return [
    {
      type: 'mine_rock',
      label: `Mine ${target.rock.label}`,
      icon: '⛏️',
      color: '#8d8a86',
      execute: () => {
        const result = swingAt(target, currentMapId);
        if (result.swung) onFarmAnimation?.('till', { x: target.x, y: target.y });
        if (result.message) onShowToast?.(result.message, result.messageType);
      },
    },
  ];
}
