/** @vitest-environment node */
/**
 * The mine lift. If it goes wrong a player is taken to the wrong level, loses
 * the stops they walked for, or cannot get to the lift at all.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { gameState } from '../GameState';
import { mapManager, transitionToMap } from '../maps';
import { generateRandomCave, MINE_SPAWN } from '../maps/mine/generateMine';
import { isLiftLevel, LIFT_POSITION } from '../maps/mine/lift';
import { MineGrid } from '../maps/mine/mineGrid';
import { TileType } from '../types';
import { joinProgress, MINE_LIFT_KEY } from '../utils/localProgress';
import { mineLift } from '../utils/mineLift';

const inFront = { x: LIFT_POSITION.x + 1, y: LIFT_POSITION.y + 1.6 };

beforeEach(() => {
  const stored = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  });
});

describe('mine lift', () => {
  it('stands on level 1 and every fifth level, where a player can walk up to it', () => {
    const problems: string[] = [];
    for (let depth = 1; depth <= 21; depth++) {
      for (const seed of [3, 7919, 65537]) {
        const { grid } = generateRandomCave(seed, depth);
        const there = grid[LIFT_POSITION.y][LIFT_POSITION.x] === TileType.MINE_LIFT;
        if (there !== isLiftLevel(depth)) problems.push(`depth ${depth}: lift is ${there}`);
        const steps = new MineGrid(grid).distancesFrom(MINE_SPAWN);
        const { x, y } = LIFT_POSITION;
        if (steps[(y + 1) * grid[0].length + x + 1] < 0) problems.push(`depth ${depth}: cut off`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('opens a stop once, on arriving there', () => {
    expect(mineLift.arrive(1)).toBe(false);
    expect(mineLift.arrive(4)).toBe(false);
    expect(mineLift.arrive(5)).toBe(true);
    expect(mineLift.arrive(5)).toBe(false);
    expect(localStorage.getItem(MINE_LIFT_KEY)).toBe('5');
    expect(mineLift.available()).toEqual([1, 5]);
    expect(mineLift.next()).toBe(10);
    // A lift may be ridden past stops that were never seen.
    expect(mineLift.arrive(15)).toBe(true);
    expect(mineLift.available()).toEqual([1, 5, 10, 15]);
  });

  it('takes the player to the same cave as walking there', () => {
    const walkTo = (depth: number) => {
      gameState.setCaveDepth(0);
      let id = '';
      for (let i = 0; i < depth; i++) id = transitionToMap('RANDOM_CAVE', MINE_SPAWN).map.id;
      return id;
    };
    const walked = walkTo(5);
    gameState.setCaveDepth(4);
    expect(transitionToMap('RANDOM_CAVE', MINE_SPAWN).map.id).toBe(walked);
    expect(gameState.getCaveDepth()).toBe(5);
  });

  it('is used from in front of it, not from where you arrive', () => {
    gameState.setCaveDepth(0);
    transitionToMap('RANDOM_CAVE', MINE_SPAWN);
    const id = mapManager.getCurrentMapId()!;
    expect(mineLift.isInReach(inFront, id)).toBe(true);
    expect(mineLift.isInReach(MINE_SPAWN, id)).toBe(false);
    expect(mineLift.isAt({ x: LIFT_POSITION.x + 1, y: LIFT_POSITION.y - 1 }, id)).toBe(true);
    expect(mineLift.isAt(inFront, id)).toBe(false);
    expect(mineLift.isInReach(inFront, 'village')).toBe(false);
  });

  it('keeps the deeper stop when two devices are joined', () => {
    const at = (depth: string) => ({ [MINE_LIFT_KEY]: depth });
    expect(joinProgress(at('20'), at('5'))).toEqual(at('20'));
    expect(joinProgress(at('5'), at('20'))).toEqual(at('20'));
    expect(joinProgress(at('5'), {})).toEqual(at('5'));
  });
});
