/** @vitest-environment node */
/**
 * Nigel the bat lives in the first cave and comes out to the village at night.
 * He is two NPC entries, so the mistakes to catch are him being in both places,
 * in neither (dawn and dusk are easy to forget), or his shop reply doing nothing.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NIGELS_SHOP_ID } from '../data/shopIds';
import { village } from '../maps/definitions/village';
import { generateRandomCave } from '../maps/procedural';
import { npcManager } from '../NPCManager';
import { TileType, type MapDefinition } from '../types';
import { handleDialogueAction } from '../utils/dialogueHandlers';
import { eventBus, GameEvent } from '../utils/EventBus';
import { friendshipManager } from '../utils/FriendshipManager';
import { shopManager } from '../utils/ShopManager';
import { TimeManager, TimeOfDay } from '../utils/TimeManager';

const nigelIn = (map: MapDefinition) => map.npcs?.find((npc) => npc.name === 'Nigel');

afterEach(() => vi.restoreAllMocks());

describe('Nigel the bat', () => {
  it('only opens his wings while the player is near', () => {
    const cave = generateRandomCave(1, 1);
    const nigel = nigelIn(cave)!;
    const now = TimeManager.getCurrentTime();
    vi.spyOn(TimeManager, 'getCurrentTime').mockReturnValue({ ...now, timeOfDay: TimeOfDay.DAY });
    npcManager.registerNPCs(cave.id, [nigel]);
    npcManager.setCurrentMap(cave.id);
    const wingsOpen = () => !nigel.sprite.includes('waiting');
    const playerAt = (distance: number) =>
      npcManager.updateNPCs(0.016, { x: nigel.position.x + distance, y: nigel.position.y });

    playerAt(8);
    expect(wingsOpen()).toBe(false);
    playerAt(1.5);
    expect(wingsOpen()).toBe(true);
    playerAt(8);
    expect(wingsOpen()).toBe(false);
  });

  it('is in exactly one place at every time of day', () => {
    const now = TimeManager.getCurrentTime();
    for (const timeOfDay of Object.values(TimeOfDay)) {
      vi.spyOn(TimeManager, 'getCurrentTime').mockReturnValue({ ...now, timeOfDay });
      const outside = nigelIn(village)?.customVisibility?.();
      const inside = nigelIn(generateRandomCave(1, 1))?.customVisibility?.();
      expect([timeOfDay, outside, inside]).toEqual([
        timeOfDay,
        timeOfDay === TimeOfDay.NIGHT,
        timeOfDay !== TimeOfDay.NIGHT,
      ]);
    }
  });

  it('stands on clear floor near the way in, in the first cave only', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const cave = generateRandomCave(seed, 1);
      const { x, y } = nigelIn(cave)!.position;
      expect(cave.grid[y][x], `seed ${seed}`).toBe(TileType.MINE_FLOOR);
      expect(Math.hypot(x - cave.spawnPoint.x, y - cave.spawnPoint.y)).toBeLessThan(4);
    }
    expect(nigelIn(generateRandomCave(1, 2))).toBeUndefined();
  });

  it('introduces himself until the player answers, then knows them in both places', () => {
    const met = new Set<string>();
    vi.spyOn(friendshipManager, 'hasNpcMilestone').mockImplementation((id, m) => met.has(id + m));
    vi.spyOn(friendshipManager, 'markNpcMilestone').mockImplementation((id, m) => {
      met.add(id + m);
    });
    const [inCave, inVillage] = [nigelIn(generateRandomCave(1, 1))!, nigelIn(village)!];

    // The dialogue box asks about the greeting more than once as it opens.
    expect(handleDialogueAction(inCave.id, 'greeting')).toBeUndefined();
    expect(handleDialogueAction(inCave.id, 'greeting')).toBeUndefined();
    handleDialogueAction(inCave.id, 'wings');

    for (const nigel of [inCave, inVillage]) {
      const again = nigel.dialogue.find(
        ({ id }) => id === handleDialogueAction(nigel.id, 'greeting')
      );
      expect(again?.text).not.toBe(nigel.dialogue[0].text);
      expect(again?.responses).toEqual(nigel.dialogue[0].responses);
    }
  });

  it('opens his tool shop from a reply in both places', () => {
    const opened = vi.fn();
    const stop = eventBus.on(GameEvent.NPC_SHOP_OPENED, opened);
    for (const map of [village, generateRandomCave(1, 1)]) {
      const nigel = nigelIn(map)!;
      const reply = nigel.dialogue[0].responses?.find((r) => r.text === 'Show me your tools');
      handleDialogueAction(nigel.id, reply!.nextId!);
    }
    stop();
    expect(opened.mock.calls).toEqual([[{ shopId: NIGELS_SHOP_ID }], [{ shopId: NIGELS_SHOP_ID }]]);
    expect(shopManager.getInventoryForShop(NIGELS_SHOP_ID).map((item) => item.itemId)).toEqual([
      'tool_pickaxe',
      'tool_hoe',
      'tool_watering_can',
      'tool_skis',
      'furniture_campfire',
    ]);
  });
});
