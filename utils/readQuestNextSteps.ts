import {
  getBasketContents,
  getMessRemaining,
  MAX_BASKET_MEALS,
} from '../data/questHandlers/mrFoxPicnicHandler';
import { QUEST_ITEMS } from '../data/questHandlers/estrangedSistersHandler';
import { readPaintingNextStep } from './paintingLesson';
import { cookingManager } from './CookingManager';
import { inventoryManager } from './inventoryManager';
import { eventChainManager } from './EventChainManager';
import { Season, TimeManager } from './TimeManager';
import { getItem } from '../data/items';
import { isCookingDomain } from '../data/recipes';
import {
  getCurrentSeasonTask,
  hasCompletedSeason,
} from '../data/questHandlers/gardeningQuestHandler';
import {
  getCobwebsRemaining,
  isTeaDelivered,
  areCookiesDelivered,
  isAltheaChoresDone,
} from '../data/questHandlers/altheaChoresHandler';
import {
  picnicNextStep,
  sistersNextStep,
  lightsNextStep,
  kittenNextStep,
  beachNextStep,
  cookingNextStep,
  gardeningNextStep,
  altheaNextStep,
  type QuestNextStep,
} from './questNextSteps';

export function readCookingNextStep(): QuestNextStep | undefined {
  if (!cookingManager.isRecipeBookUnlocked() || cookingManager.isCookingCourseComplete()) return;
  return cookingNextStep({
    teaComplete: cookingManager.isFireplaceTutorialComplete(),
    lessons: cookingManager.getAvailableLessons().map((r) => `${r.category}: ${r.displayName}`),
    recipes: cookingManager
      .getUnlockedRecipes()
      .filter((r) => isCookingDomain(r.category))
      .map((r) => ({
        name: r.displayName,
        timesCooked: cookingManager.getProgress(r.id)?.timesCooked ?? 0,
        mastered: cookingManager.isRecipeMastered(r.id),
        missing: cookingManager
          .getMissingIngredients(r.id)
          .map((i) => `${i.need - i.have} ${getItem(i.itemId)?.displayName ?? i.itemId}`),
      })),
  });
}
export function readQuestNextStep(id: string): QuestNextStep | undefined {
  if (id === 'gardening_quest')
    return gardeningNextStep({
      offered: eventChainManager.getProgress(id)?.currentStageId === 'offered',
      season: TimeManager.getCurrentTime().season,
      task: getCurrentSeasonTask(),
      completed: (['spring', 'summer', 'autumn'] as const).filter(hasCompletedSeason),
      cropCount: inventoryManager
        .getInventoryData()
        .items.filter((i) => i.itemId.startsWith('crop_'))
        .reduce((n, i) => n + i.quantity, 0),
      honeyCount: inventoryManager.getQuantity('honey'),
    });
  if (id === 'althea_chores')
    return altheaNextStep({
      done: isAltheaChoresDone(),
      cobwebsRemaining: getCobwebsRemaining(),
      teaDelivered: isTeaDelivered(),
      cookiesDelivered: areCookiesDelivered(),
      teaCount: inventoryManager.getQuantity('food_tea'),
      cookiesCount: inventoryManager.getQuantity('food_cookies'),
      cookiesUnlocked: cookingManager.isRecipeUnlocked('cookies'),
    });

  const progress = eventChainManager.getProgress(id);
  if (!progress || progress.completed) return;
  const stage = progress.currentStageId;
  switch (id) {
    case 'mr_fox_picnic':
      return picnicNextStep(stage, {
        blanket: inventoryManager.getQuantity('quest_picnic_blanket') > 0,
        basket: inventoryManager.getQuantity('quest_picnic_basket') > 0,
        piles: getMessRemaining(),
        meals: getBasketContents().length,
        capacity: MAX_BASKET_MEALS,
      });
    case 'estranged_sisters':
      return sistersNextStep(
        stage,
        inventoryManager.getQuantity(QUEST_ITEMS.LETTER) > 0,
        inventoryManager.getQuantity(QUEST_ITEMS.PHOTO) > 0
      );
    case 'lost_kitten':
      return kittenNextStep(stage);
    case 'mysterious_lights': {
      const wait = eventChainManager.getChain(id)?.stageMap.get(stage)?.waitDays ?? 0;
      return lightsNextStep(
        stage,
        eventChainManager.isChainCompleted('witch_garden'),
        wait - (eventChainManager.getDaysSinceStageEntered(id) ?? 0)
      );
    }
    case 'eugene_and_shella': {
      const time = TimeManager.getCurrentTime();
      return beachNextStep(
        stage,
        time.season === Season.SUMMER,
        TimeManager.isFixedNightWindow(time.hour)
      );
    }
  }
}

/** Only active personal objectives can advertise a useful NPC conversation. */
export function readQuestConversations() {
  const steps = [
    readCookingNextStep(),
    readPaintingNextStep(),
    ...eventChainManager.getActiveChains().map((progress) => readQuestNextStep(progress.chainId)),
  ];
  const cues = new Map<string, NonNullable<QuestNextStep['conversation']>>();
  for (const step of steps) {
    const cue = step?.conversation;
    if (cue && (!cues.has(cue.npcId) || cue.kind === 'delivery')) cues.set(cue.npcId, cue);
  }
  return cues;
}
