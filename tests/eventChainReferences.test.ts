/**
 * Every quest a choice waits for must exist.
 *
 * "We should ask the witch" in Strange Lights waited for `witch_garden_quest`;
 * the quest is called `witch_garden`, so nobody could ever pick it.
 */
/** @vitest-environment node */
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('every quest named in a choice exists', () => {
  const files = readdirSync('data/eventChains').filter((file) => file.endsWith('.yaml'));
  const sources = files.map((file) => [file, readFileSync(`data/eventChains/${file}`, 'utf8')]);
  const ids = new Set(sources.map(([, source]) => source.match(/^id:\s*(\S+)/m)?.[1]));
  const named = sources.flatMap(([file, source]) =>
    [...source.matchAll(/^\s+(?:questCompleted|questStarted|quest):\s*(\S+)/gm)].map((m) => ({
      file,
      id: m[1].replace(/['"]/g, ''),
    }))
  );
  expect(named.length).toBeGreaterThan(0);
  expect(named.filter(({ id }) => !ids.has(id))).toEqual([]);
});
