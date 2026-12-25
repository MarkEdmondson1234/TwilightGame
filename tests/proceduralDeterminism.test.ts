/**
 * @vitest-environment node
 *
 * Procedural maps must be a pure function of (seed, depth).
 *
 * This is what makes the forest, the mines and the lava levels shareable. The
 * map id `forest_<seed>` is the presence room key, and the seed is
 * `hash(forest:totalDays:depth)` — so two players who walk through the same
 * door on the same day hold the same id and must rebuild the same world from
 * it. They did not: the seed only steered a handful of NPC spawn rolls, while
 * the terrain — grass patches, every tree, the lakes, the crystals, the wolf,
 * the shop door — came out of raw `Math.random()`. Two friends entering the
 * forest together stood in the same room looking at different forests.
 *
 * The source scan below is the real guard. Any new `Math.random()` in
 * maps/procedural.ts silently reintroduces the bug, and no gameplay test would
 * notice, because a randomly generated forest looks perfectly fine on its own.
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import ts from 'typescript';
import { generateRandomForest, generateRandomCave, generateLavaMap } from '../maps/procedural';
import { dailyProceduralSeed, calendarDayKey } from '../maps/index';
import type { MapDefinition } from '../types';

/** Inspect executable calls, so comments and string literals cannot trip the guard. */
function nondeterministicCalls(source: string): string[] {
  const file = ts.createSourceFile('procedural.ts', source, ts.ScriptTarget.Latest, true);
  const offenders: string[] = [];
  function visit(node: ts.Node): void {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const { expression: receiver, name } = node.expression;
      if (ts.isIdentifier(receiver)) {
        const random = receiver.text === 'Math' && name.text === 'random';
        const clock = receiver.text === 'Date' && name.text === 'now';
        const parent = node.parent;
        // The seed is the one clock-dependent value callers may supply themselves.
        const seedDefault =
          ts.isParameter(parent) &&
          parent.initializer === node &&
          ts.isIdentifier(parent.name) &&
          parent.name.text === 'seed';
        if (random || (clock && !seedDefault)) {
          const { line } = file.getLineAndCharacterOfPosition(node.getStart(file));
          offenders.push(`${line + 1}: ${node.getText(file)}`);
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  return offenders;
}

describe('procedural source guard', () => {
  it('ignores line comments, block comments and descriptive strings (#110)', () => {
    expect(
      nondeterministicCalls(`
      // Avoid Math.random() and Date.now().
      /* Math.random() must not drive generation. Date.now() either. */
      const explanation = 'Math.random() and Date.now()';
    `)
    ).toEqual([]);
  });

  it.each(['Math.random()', 'Math . random ()', 'Math.random\n()', 'Date.now()'])(
    'still rejects executable %s, including inside template expressions',
    (call) => {
      expect(nondeterministicCalls(`const value = ${call};`)).toHaveLength(1);
      expect(nondeterministicCalls('const value = `${' + call + '}`;')).toHaveLength(1);
    }
  );

  it('permits a seed default but still rejects a clock read in the same function', () => {
    expect(
      nondeterministicCalls('function generate(seed: number = Date.now()) { return Date.now(); }')
    ).toEqual(['1: Date.now()']);
  });
});

/** The parts of a generated map two players must agree on, pixel for pixel. */
function comparable(map: MapDefinition) {
  return {
    id: map.id,
    width: map.width,
    height: map.height,
    spawnPoint: map.spawnPoint,
    grid: map.grid,
    transitions: map.transitions,
    // NPC animation state carries Date.now() timestamps, which are not part of
    // the world layout. Identity and placement are.
    npcs: (map.npcs ?? []).map((npc) => ({
      id: npc.id,
      name: npc.name,
      position: npc.position,
    })),
  };
}

const GENERATORS: Array<[string, (seed: number, depth: number) => MapDefinition]> = [
  ['forest', generateRandomForest],
  ['cave', generateRandomCave],
  ['lava', generateLavaMap],
];

describe('procedural map determinism', () => {
  for (const [kind, generate] of GENERATORS) {
    it(`${kind}: the same (seed, depth) rebuilds the identical map`, () => {
      const a = comparable(generate(123456, 2));
      const b = comparable(generate(123456, 2));
      expect(b).toEqual(a);
    });

    it(`${kind}: a different seed produces a different map`, () => {
      const a = comparable(generate(123456, 2));
      const b = comparable(generate(987654, 2));
      expect(b).not.toEqual(a);
    });

    it(`${kind}: the id names the seed, so it identifies one shared world`, () => {
      expect(generate(4242, 1).id).toBe(`${kind}_4242`);
    });
  }

  it('generation reads no clock and no unseeded randomness', () => {
    const folders = ['mine', 'forest', 'lava'].map((name) => join(__dirname, '../maps', name));
    const files = [
      join(__dirname, '../maps/procedural.ts'),
      ...folders.flatMap((folder) => readdirSync(folder).map((file) => join(folder, file))),
    ];

    const offenders = files.flatMap((file) => nondeterministicCalls(readFileSync(file, 'utf-8')));

    expect(
      offenders,
      'maps/procedural.ts, maps/mine/, maps/forest/ and maps/lava/ must derive every random choice from its seed ' +
        '(use the local `rng()` / `rand()`), or two players entering the same ' +
        'map id will see different worlds:\n' +
        offenders.join('\n')
    ).toEqual([]);
  });
});

/**
 * The seed rotates on the real calendar date, not the in-game one.
 *
 * An in-game day is two real hours, so keying on `TimeManager`'s `totalDays`
 * reshuffled the forest twelve times a day — and anyone standing in one when it
 * rolled over was stranded in a world no new arrival could reach.
 */
describe('daily procedural seed', () => {
  it('is stable across a whole real day and both players', () => {
    expect(dailyProceduralSeed('forest', 1)).toBe(dailyProceduralSeed('forest', 1));
  });

  it('separates kinds and depths', () => {
    expect(dailyProceduralSeed('forest', 1)).not.toBe(dailyProceduralSeed('cave', 1));
    expect(dailyProceduralSeed('forest', 1)).not.toBe(dailyProceduralSeed('forest', 2));
  });

  it('keys on a UTC calendar date, so both devices agree whatever their timezone', () => {
    expect(calendarDayKey(Date.UTC(2026, 8, 8, 23, 59))).toBe('2026-09-08');
    expect(calendarDayKey(Date.UTC(2026, 8, 9, 0, 1))).toBe('2026-09-09');
    // Two hours apart — one in-game day — must NOT be a different world.
    expect(calendarDayKey(Date.UTC(2026, 8, 8, 10, 0))).toBe(
      calendarDayKey(Date.UTC(2026, 8, 8, 12, 0))
    );
  });
});
