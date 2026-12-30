/** @vitest-environment node */
/**
 * Progress outside GameState reaches the cloud only if its key is listed in
 * utils/localProgress.ts. Quests were saved in one browser for months under a
 * comment saying they were synced; nothing failed, they just stayed behind.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Files allowed to write localStorage directly, and why that is not lost progress. */
const DIRECT_WRITES: Record<string, string> = {
  'GameState.ts': 'the save itself',
  'firebase/syncManager.ts': 'sync bookkeeping',
  'firebase/sunholoAuth.ts': 'one-time sign-in secret, must never leave the device',
  'utils/localProgress.ts': 'the one route for progress',
  'utils/playActivity.ts': 'sync bookkeeping',
  'services/aiChatHistory.ts': 'synced as the conversations document',
  'services/diaryService.ts': 'synced as diary entries',
  'utils/paintingImageService.ts': 'synced as paintings',
  'hooks/useHomeScreenTip.ts': 'per device',
  'hooks/useSaveReminder.ts': 'per device',
  'services/anthropicClient.ts': 'secret, must never leave the device',
  'utils/AudioManager.ts': 'per device',
  'utils/debugLog.ts': 'per device',
  'utils/dpadPreference.ts': 'per device',
  'utils/zoomPreference.ts': 'per device',
};

describe('progress kept outside GameState', () => {
  it('is written through writeProgress, or is listed as not being progress', () => {
    const files = execFileSync('git', ['ls-files', '*.ts', '*.tsx'], { encoding: 'utf8' })
      .split('\n')
      .filter((file) => file && !/^(tests|scripts)\//.test(file));
    const unlisted = files.filter((file) => {
      let source = '';
      try {
        source = readFileSync(file, 'utf8');
      } catch {
        return false; // Deleted but not committed yet
      }
      const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
      return /localStorage\.setItem\(/.test(code) && !(file in DIRECT_WRITES);
    });
    expect(
      unlisted,
      'If this is player progress, use writeProgress() and add the key to utils/localProgress.ts; ' +
        'otherwise add the file to DIRECT_WRITES with the reason'
    ).toEqual([]);
  });
});
