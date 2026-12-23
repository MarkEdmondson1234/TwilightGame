import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * The checkout whose incoming-art/ and dist-preview/ the page serves. Several
 * agents work in git worktrees; both folders are ignored by git, so a worktree
 * has neither, and a preview built into one would never be seen.
 */
export function mainCheckout(cwd = import.meta.dirname) {
  const args = ['rev-parse', '--path-format=absolute', '--git-common-dir'];
  return dirname(execFileSync('git', args, { cwd, encoding: 'utf8' }).trim());
}

/** The page's private address. Kept out of git because the repository is public. */
export function pageLink(root = mainCheckout()) {
  const file = join(root, 'incoming-art/page-link.txt');
  return existsSync(file) ? readFileSync(file, 'utf8').trim() : null;
}
