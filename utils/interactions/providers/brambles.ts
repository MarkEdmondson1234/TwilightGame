/** Clearing brambles in the forest. From out of reach a click simply walks over. */
import type { AvailableInteraction, InteractionContext, ProviderResult } from '../types';
import { areInReach, bramblesAt, tugAt } from '../../brambles';

export function bramblesProvider(ctx: InteractionContext): ProviderResult {
  const { position, playerPosition, currentMapId, onFarmAnimation, onShowToast } = ctx;
  const at = bramblesAt(position, currentMapId);
  if (!at || !playerPosition || !areInReach(playerPosition, at)) return { interactions: [] };
  const interactions: AvailableInteraction[] = [
    {
      type: 'clear_brambles',
      label: 'Clear Brambles',
      icon: '🌿',
      color: '#6b8f3c',
      execute: () => {
        const result = tugAt(at, currentMapId);
        if (result.tugged) onFarmAnimation?.('till', at);
        if (result.message) onShowToast?.(result.message, result.messageType);
      },
    },
  ];
  return { interactions, exclusive: true };
}
