#!/usr/bin/env node
/**
 * node scripts/art-inbox/cli.mjs                 pictures still waiting, with their notes
 * node scripts/art-inbox/cli.mjs all             every picture
 * node scripts/art-inbox/cli.mjs done <file>...  mark as in the game (moves nothing)
 * node scripts/art-inbox/cli.mjs link            the private page, and the preview on it now
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mainCheckout, pageLink } from './checkout.mjs';
import { createStore, inspect } from './store.mjs';

const root = mainCheckout();
const store = createStore(join(root, 'incoming-art'));
const [command, ...names] = process.argv.slice(2);

if (command === 'done') {
  for (const file of names) console.log('done:', store.update(file, { status: 'done' }).file);
} else if (command === 'link') {
  const link = pageLink(root);
  console.log(
    link ? `Add art: ${link}\nPreview: ${link}TwilightGame/` : 'No page on this machine.'
  );
  const preview = join(root, 'dist-preview/preview.json');
  if (existsSync(preview)) console.log('On it now:', readFileSync(preview, 'utf8'));
} else {
  for (const { file, note, status } of store.list()) {
    if (command !== 'all' && status === 'done') continue;
    const { width, height, warnings } = await inspect(readFileSync(join(store.dir, file)));
    console.log(`[${status}] ${join(store.dir, file)} (${width}x${height})`);
    console.log(`  note: ${note ? JSON.stringify(note) : '(none)'}`);
    for (const warning of warnings) console.log(`  check: ${warning}`);
  }
}
