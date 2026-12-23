/** Opens a lava level's stage from its cave mouth, and says what to look for on arrival. */
import { useEffect } from 'react';
import { COURSES } from '../minigames/lava-leap/courses';
import { eventBus, GameEvent } from '../utils/EventBus';
import { isStageFinished, stageHere } from '../utils/lavaProgress';

interface LavaLevelsConfig {
  currentMapId: string;
  onEnterStage: () => void;
  onShowToast: (message: string, type?: 'info' | 'success') => void;
}

export function useLavaLevels({ currentMapId, onEnterStage, onShowToast }: LavaLevelsConfig): void {
  useEffect(() => eventBus.on(GameEvent.LEAP_CAVE_ENTERED, onEnterStage), [onEnterStage]);

  useEffect(() => {
    const stage = stageHere(currentMapId);
    if (!stage || isStageFinished(stage)) return;
    onShowToast(
      `Look for the crystal cave: finish ${COURSES[stage].name} to raise the bridge that leads deeper.`,
      'info'
    );
  }, [currentMapId, onShowToast]);
}
