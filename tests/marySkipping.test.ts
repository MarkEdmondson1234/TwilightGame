/**
 * @vitest-environment node
 *
 * Mary skips only while she is moving. Without the standing picture she
 * would skip on the spot through every pause and conversation.
 */
import { beforeEach, expect, it, vi } from 'vitest';
import { npcManager } from '../NPCManager';
import { npcAssets } from '../assets';
import { Direction, type NPC } from '../types';
import { mirrorsVerticalStep } from '../utils/npcs/mirrorStep';
import { createVillageChildNPC } from '../utils/npcs/village/villageChild';

const skipping: string[] = [npcAssets.mary_skip_1, npcAssets.mary_skip_2, npcAssets.mary_skip_3];
let mary: NPC;

beforeEach(() => {
  mary = createVillageChildNPC('child', { x: 5, y: 5 });
  npcManager.registerNPCs('mary_test', [mary]);
  npcManager.setCurrentMap('mary_test');
  npcManager.setNPCDialogueState('child', false); // movement state outlives re-registering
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

it('stands still when she stops or talks', () => {
  expect(draw(Direction.Left, true)).toBe(npcAssets.little_girl);
  expect(draw(Direction.Down, true)).toBe(npcAssets.little_girl);
  npcManager.setNPCDialogueState('child', true);
  expect(draw(Direction.Left, false)).toBe(npcAssets.little_girl);
});

it('is seen from behind going up, but turns round to talk', () => {
  expect([npcAssets.mary_up_1, npcAssets.mary_up_2, npcAssets.mary_up_stand]).toContain(
    draw(Direction.Up, false)
  );
  expect(draw(Direction.Up, true)).toBe(npcAssets.mary_up_stand);
  npcManager.setNPCDialogueState('child', true);
  expect(draw(Direction.Up, true)).toBe(npcAssets.little_girl);
});

it('skips towards us going down', () => {
  expect([npcAssets.mary_down_1, npcAssets.mary_down_2, npcAssets.mary_down_3]).toContain(
    draw(Direction.Down, false)
  );
});

it('is not mirrored step by step, having a drawing for each foot', () => {
  mary.direction = Direction.Up;
  mary.animatedStates!.currentFrame = 1;
  expect(mirrorsVerticalStep(mary)).toBe(false);
  // One back view used twice is how a character with a single drawing walks
  mary.animatedStates!.states.walking.directionalSprites!.up = ['/back.png', '/back.png'];
  expect(mirrorsVerticalStep(mary)).toBe(true);
});

it('keeps setting off again, turn after turn', () => {
  // The walk timer once measured from the previous turn, so every wanderer in
  // the game took one stroll after loading and then stood still for good.
  vi.useFakeTimers({ now: 1_800_000_000_000 });
  const walked: number[] = [];
  for (let turn = 0; turn < 6; turn++) {
    let distance = 0;
    for (let ms = 0; ms < 2500; ms += 50) {
      const before = { ...mary.position };
      vi.advanceTimersByTime(50);
      npcManager.updateNPCs(0.05);
      distance += Math.abs(mary.position.x - before.x) + Math.abs(mary.position.y - before.y);
    }
    walked.push(distance);
  }
  vi.useRealTimers();
  expect(walked.filter((distance) => distance > 0.2)).toHaveLength(6);
});
