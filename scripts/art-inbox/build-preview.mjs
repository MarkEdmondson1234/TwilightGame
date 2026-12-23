#!/usr/bin/env node
/**
 * Build the current working tree into dist-preview/ for the "Play the preview"
 * link on the Add art page. Usage: node scripts/art-inbox/build-preview.mjs "What to look at"
 *
 * Built without Firebase or Sentry, so trying something out can never touch a
 * real save, the shared village or the error reports.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { mainCheckout, pageLink } from './checkout.mjs';

const root = resolve(import.meta.dirname, '../..');
const env = { ...process.env, SENTRY_AUTH_TOKEN: '' };
// A blank value set here wins over .env.local.
for (const file of ['.env.example', '.env', '.env.local']) {
  if (!existsSync(join(root, file))) continue;
  const names = readFileSync(join(root, file), 'utf8').matchAll(/^\s*#?\s*(VITE_\w+)\s*=/gm);
  for (const [, name] of names) env[name] = '';
}

// Built from this checkout, served from the main one.
const served = mainCheckout();
const next = join(served, 'dist-preview.next');
const live = join(served, 'dist-preview');
rmSync(next, { recursive: true, force: true });
execFileSync('npx', ['vite', 'build', '--outDir', next, '--emptyOutDir', '--logLevel', 'warn'], {
  cwd: root,
  env,
  stdio: 'inherit',
});
const branch = execFileSync('git', ['branch', '--show-current'], { cwd: root, encoding: 'utf8' });
writeFileSync(
  join(next, 'preview.json'),
  JSON.stringify({
    about: process.argv[2] ?? '',
    branch: branch.trim(),
    builtAt: new Date().toISOString(),
  })
);
rmSync(live, { recursive: true, force: true });
renameSync(next, live);
const link = pageLink(served);
console.log(link ? `Preview ready: ${link}TwilightGame/` : 'Preview ready.');
