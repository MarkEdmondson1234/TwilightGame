/**
 * @vitest-environment node
 *
 * Mary skips only while she is moving sideways. Without the standing picture she
 * would skip on the spot through every pause and conversation.
 */
import { beforeEach, expect, it } from 'vitest';
import { npcManager } from '../NPCManager';
import { npcAssets } from '../assets';
import { Direction, type NPC } from '../types';
import { createVillageChildNPC } from '../utils/npcs/village/villageChild';

const skipping: string[] = [npcAssets.mary_skip_1, npcAssets.mary_skip_2, npcAssets.mary_skip_3];
let mary: NPC;

beforeEach(() => {
  mary = createVillageChildNPC('child', { x: 5, y: 5 });
  npcManager.registerNPCs('mary_test', [mary]);
  npcManager.setCurrentMap('mary_test');
});

/** One picture update, with her walking `direction` and no wandering decisions. */
function draw(direction: Direction, waiting: boolean) {
  const internals = npcManager as unknown as {
    npcStates: Map<string, { isWaiting: boolean }>;
    updateAnimatedStates(now: number): boolean;
  };
  internals.npcStates.get('child')!.isWaiting = waiting;
  mary.direction = direction;
  internals.updateAnimatedStates(Date.now());
  return mary.sprite;
}

it('is called Mary', () => expect(mary.name).toBe('Mary'));

it('skips left and right, and her drawings face left', () => {
  expect(skipping).toContain(draw(Direction.Left, false));
  expect(skipping).toContain(draw(Direction.Right, false));
  expect(mary.reverseFlip).toBe(true);
});

it('stands still when she stops, talks, or walks up and down', () => {
  expect(draw(Direction.Left, true)).toBe(npcAssets.little_girl);
  expect(draw(Direction.Up, false)).toBe(npcAssets.little_girl);
  npcManager.setNPCDialogueState('child', true);
  expect(draw(Direction.Left, false)).toBe(npcAssets.little_girl);
});
