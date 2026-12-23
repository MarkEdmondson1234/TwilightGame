/** @vitest-environment node */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateLavaMap } from '../maps/procedural';
import { LAVA_LEAP_GUIDE_NAME } from '../utils/npcs/mine/lavaLeapGuide';
import { npcManager } from '../NPCManager';
import * as actions from '../utils/actionHandlers';
import { npcProvider } from '../utils/interactions/providers/npc';
import type { InteractionContext } from '../utils/interactions/types';

afterEach(() => vi.restoreAllMocks());

describe('Lava Leap discovery', () => {
  it('offers and launches the game for Cinder despite a procedurally generated NPC id', () => {
    const guide = generateLavaMap(42).npcs!.find((npc) => npc.name === LAVA_LEAP_GUIDE_NAME)!;
    vi.spyOn(actions, 'checkNPCInteraction').mockReturnValue(guide.id);
    vi.spyOn(npcManager, 'getNPCAtPosition').mockReturnValue(guide);
    const onOpenMiniGame = vi.fn();
    const offered = npcProvider({
      position: guide.position,
      onOpenMiniGame,
    } as unknown as InteractionContext);
    const game = offered.find((option) => option.label === 'Lava Leap');
    expect(game).toBeDefined();
    game!.execute();
    expect(onOpenMiniGame).toHaveBeenCalledWith(
      'lava-leap',
      expect.objectContaining({ triggerType: 'npc', npcId: guide.id })
    );
  });
});
