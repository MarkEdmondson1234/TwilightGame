import type { MiniGameDefinition } from '../types';
import { lazyMiniGame } from '../lazyMiniGame';

const CrateTrailGame = lazyMiniGame(() => import('./CrateTrailGame').then((m) => m.CrateTrailGame));

/** Separate identity and completion path: no Wizard Trials cutscene or unlock. */
export const crateTrailDefinition: MiniGameDefinition = {
  id: 'crate-trail',
  displayName: 'Play Crate Trail',
  description:
    'Help the village child clear a tiny delivery path. Undo and try again whenever you like.',
  icon: '📦',
  colour: '#a16207',
  component: CrateTrailGame,
  triggers: { npcId: 'child' },
  customBackdrop: true,
};
