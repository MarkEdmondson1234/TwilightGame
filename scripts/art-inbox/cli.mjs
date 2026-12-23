#!/usr/bin/env node
/**
 * node scripts/art-inbox/cli.mjs                 pictures still waiting, with their notes
 * node scripts/art-inbox/cli.mjs all             every picture
 * node scripts/art-inbox/cli.mjs done <file>...  mark as in the game (moves nothing)
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createStore, inspect } from './store.mjs';

const store = createStore(resolve(import.meta.dirname, '../../incoming-art'));
const [command, ...names] = process.argv.slice(2);

if (command === 'done') {
  for (const file of names) console.log('done:', store.update(file, { status: 'done' }).file);
} else {
  for (const { file, note, status } of store.list()) {
    if (command !== 'all' && status === 'done') continue;
    const { width, height, warnings } = await inspect(readFileSync(join(store.dir, file)));
    console.log(`[${status}] ${join(store.dir, file)} (${width}x${height})`);
    console.log(`  note: ${note ? JSON.stringify(note) : '(none)'}`);
    for (const warning of warnings) console.log(`  check: ${warning}`);
  }
}
