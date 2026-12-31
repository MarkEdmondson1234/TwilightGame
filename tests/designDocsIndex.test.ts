/**
 * Design-doc archive and index integrity checks.
 *
 * WHY THIS EXISTS
 * ---------------
 * Shipped plans left behind in `design_docs/planned/` look like open work to
 * both contributors and autonomous mission runs. Archiving implemented plans
 * into `design_docs/implemented/`, keeping the planned/developer indexes in
 * sync, and marking `docs/KNOWN_ISSUES.md` as historical prevent duplicate work
 * and stale links.
 *
 * HOW TO FIX A FAILURE
 * --------------------
 * - Move completed design docs into `design_docs/implemented/` and update any
 *   relative markdown links that cross between `planned/` and `implemented/`.
 * - Keep every relative link in `design_docs/planned/README.md` and
 *   `docs/README.md` pointing to a file that exists on disk.
 */

/** @vitest-environment node */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PLANNED_DIR = path.join(REPO_ROOT, 'design_docs', 'planned');
const IMPLEMENTED_DIR = path.join(REPO_ROOT, 'design_docs', 'implemented');

const ARCHIVED_SHIPPED_DOCS = [
  'AI_CONVERSATIONS.md',
  'CODEBASE_SIMPLIFICATION.md',
  'COSTUMES_SPRINT.md',
  'DEPTH_SORTING.md',
  'FARMING_REFACTOR.md',
  'FIREBASE_PERSISTENCE.md',
  'IMPLEMENTATION_STATUS.md',
  'NPC_GARDENS.md',
  'NPC_GARDENS_SPRINT.md',
  'PERFORMANCE_OPTIMISATIONS.md',
  'PIXI_API_REFERENCE.md',
  'PIXI_MIGRATION.md',
  'SENTRY_LOGGING_GAPS.md',
] as const;

const ACTIVE_PLAN_DOCS = [
  'MOBILE_UX_SMALL_SCREENS.md',
  'QUEST_ONBOARDING_PLAN.md',
  'PERFORMANCE_MOBILE_PLAN.md',
  'PERFORMANCE_HANDOVER.md',
  'MULTIPLAYER.md',
  '../twilight-mission.md',
] as const;

const ATTENDED_BLOCKED_DOCS = [
  'SUNHOLO_AUTH.md',
  'ART_INTEGRATION_BACKLOG.md',
  'SEASONAL_COTTAGE_SPRITES.md',
] as const;

function collectBrokenRelativeLinks(docRelativePath: string): string[] {
  const fullPath = path.join(REPO_ROOT, docRelativePath);
  const content = fs.readFileSync(fullPath, 'utf8');
  const baseDir = path.dirname(fullPath);
  const broken: string[] = [];

  for (const match of content.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
    const rawHref = match[1].trim();
    if (
      !rawHref ||
      rawHref.startsWith('http://') ||
      rawHref.startsWith('https://') ||
      rawHref.startsWith('#') ||
      rawHref.startsWith('mailto:')
    ) {
      continue;
    }

    const targetPath = rawHref.split('#')[0];
    if (!targetPath) continue;

    const resolved = path.resolve(baseDir, targetPath);
    if (!fs.existsSync(resolved)) {
      broken.push(`${docRelativePath}: ${rawHref} -> ${path.relative(REPO_ROOT, resolved)}`);
    }
  }

  return broken;
}

describe('Design documentation archive and indexes', () => {
  it('stores all shipped plans in design_docs/implemented/ rather than planned/', () => {
    const missingFromImplemented = ARCHIVED_SHIPPED_DOCS.filter(
      (name) => !fs.existsSync(path.join(IMPLEMENTED_DIR, name))
    );
    const stillInPlanned = ARCHIVED_SHIPPED_DOCS.filter((name) =>
      fs.existsSync(path.join(PLANNED_DIR, name))
    );

    expect(missingFromImplemented).toEqual([]);
    expect(stillInPlanned).toEqual([]);
  });

  it('keeps all relative markdown links valid in design_docs/planned/README.md and docs/README.md', () => {
    const broken = [
      ...collectBrokenRelativeLinks('design_docs/planned/README.md'),
      ...collectBrokenRelativeLinks('docs/README.md'),
    ];

    expect(broken).toEqual([]);
  });

  it('keeps cross-directory links between PERFORMANCE_MOBILE_PLAN and PERFORMANCE_OPTIMISATIONS valid', () => {
    const broken = [
      ...collectBrokenRelativeLinks('design_docs/planned/PERFORMANCE_MOBILE_PLAN.md'),
      ...collectBrokenRelativeLinks('design_docs/implemented/PERFORMANCE_OPTIMISATIONS.md'),
    ];

    expect(broken).toEqual([]);
  });

  it('indexes active plans and marks attended/blocked docs in design_docs/planned/README.md', () => {
    const readme = fs.readFileSync(path.join(PLANNED_DIR, 'README.md'), 'utf8');

    for (const plan of ACTIVE_PLAN_DOCS) {
      expect(readme).toContain(plan);
    }

    for (const blocked of ATTENDED_BLOCKED_DOCS) {
      expect(readme).toContain(blocked);
    }

    expect(readme).toMatch(/Attended\s*\/\s*Blocked/i);
  });

  it('marks docs/KNOWN_ISSUES.md as historical notes pointing active bugs to GitHub Issues', () => {
    const knownIssuesTop = fs
      .readFileSync(path.join(REPO_ROOT, 'docs', 'KNOWN_ISSUES.md'), 'utf8')
      .split('\n')
      .slice(0, 20)
      .join('\n');

    expect(knownIssuesTop).toMatch(/historical/i);
    expect(knownIssuesTop).toMatch(/GitHub Issues/i);
  });
});
