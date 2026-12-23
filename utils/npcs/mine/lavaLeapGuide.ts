import { NPCBehavior, type NPC, type Position } from '../../../types';
import { createLavaFrogWorkerNPC } from './lavaFrogWorker';
import { stageQuest } from '../../../maps/lava/levels';
import { COURSES, type CourseId } from '../../../minigames/lava-leap/courses';

export const LAVA_LEAP_GUIDE_NAME = 'Cinder the Guide';

const ABOUT_STAGE: Record<CourseId, string> = {
  lava: "This one is where we all start. You'll learn Frost and Wind on the way across, and find Earth at the far end.",
  grotto:
    'This is the Crystal Grotto: deep pools, and nothing to stand on but what you freeze. Frost is the one you want.',
  heights:
    'These are the Mushroom Heights. It is a long way up and a long way down, so keep Wind ready.',
  forge:
    'This is the Old Forge. The chutes go off in threes. Seal them with Earth and hurry through before the lids lift.',
};

/** The frog beside each level's crystal cave, who raises the bridge when its stage is finished. */
export function createLavaLeapGuide(id: string, position: Position, stage: CourseId): NPC {
  const worker = createLavaFrogWorkerNPC(id, position, LAVA_LEAP_GUIDE_NAME);
  const quest = stageQuest(stage);
  return {
    ...worker,
    behavior: NPCBehavior.STATIC,
    dialogue: [
      {
        id: 'bridge_up',
        requiredQuest: quest,
        requiredQuestStage: 1,
        text: `Ribbit! You made it through ${COURSES[stage].name}, so the bridge is up. The way deeper is open to you now. You can go through the cave again whenever you like: there may be treasure you missed.`,
        responses: [
          { text: 'Thank you, Cinder!' },
          { text: 'Remind me about the crystals.', nextId: 'lava_leap_crystals' },
        ],
      },
      {
        id: 'greeting',
        hiddenIfQuestAtMinStage: { questId: quest, stage: 1 },
        text: `Ribbit! I'm Cinder. I look after the bridges down here. The one that leads deeper is under the lava, and I'll raise it once you have been through this crystal cave. ${ABOUT_STAGE[stage]}`,
        responses: [
          { text: 'How do the crystals work?', nextId: 'lava_leap_crystals' },
          { text: 'How do I start?', nextId: 'lava_leap_start' },
          { text: 'Tell me about your work.', nextId: 'about_mining' },
          { text: 'Perhaps later. Thank you!' },
        ],
      },
      {
        id: 'lava_leap_crystals',
        text: "Frost makes stepping stones, Wind lifts you to high ledges, and Earth seals a nearby lava vent for four seconds. If you slip, I'll whisk you back to the last safe haven, and you keep any treasure you have found.",
        responses: [{ text: 'How do I start?', nextId: 'lava_leap_start' }],
      },
      {
        id: 'lava_leap_start',
        text: 'Walk up to the cave beside me and go in, or choose Lava Leap when you click or tap me. Every level has a different cave. After the fourth one, well... mind your manners. That is where the King lives.',
      },
      ...worker.dialogue.filter((node) => node.id !== 'greeting'),
    ],
  };
}
