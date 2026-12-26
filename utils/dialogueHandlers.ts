import { getMumTeaAcknowledgement } from './mumTeaAcknowledgement';
import { startTinyWreathLesson } from './tinyWreathLesson';
import { startPaintingLesson, finishPaintingLesson } from './paintingLesson';
import { inventoryManager } from './inventoryManager';
import { characterData } from './CharacterData';
import { cutsceneManager } from './CutsceneManager';
import { friendshipManager } from './FriendshipManager';
import { npcManager } from '../NPCManager';
import { rememberActivityLead } from './activityLeadStorage';
import { cookingManager } from './CookingManager';
import { debugLog } from './debugLog';
import { eventBus, GameEvent } from './EventBus';
import { handleNigelGreeting } from './npcs/mine/nigel';
import { handleNigelUpgrade, NIGEL_SHOP_NODE } from './npcs/mine/nigelPickaxes';
import { MR_BERNARDS_SHOP_NODE } from './npcs/mrBernards';
import { MR_BERNARDS_SHOP_ID, NIGELS_SHOP_ID } from '../data/shopIds';
import { startFairyQueenQuest, markPotionReceived } from '../data/questHandlers/fairyQueenHandler';
import {
  setQuestOffered,
  startGardeningQuest,
  assignSeasonTask,
  getAvailableSeasonTask,
  isWinter,
  isGardeningQuestActive,
  getCurrentSeasonTask,
  markSeasonCompleted,
  hasCompletedSeason,
} from '../data/questHandlers/gardeningQuestHandler';
import { startFairyBluebellsQuest } from '../data/questHandlers/fairyBluebellsHandler';
import {
  startMrFoxPicnic,
  handleBlanketGiven,
  handleBasketGiven,
  isMrFoxPicnicAtStage,
  isBasketFull,
  QUEST_ID as MFP_QUEST_ID,
  consumeProximityOfferPending,
} from '../data/questHandlers/mrFoxPicnicHandler';
import { eventChainManager } from './EventChainManager';
import { npcGardenManager } from './NpcGardenManager';
import { getGardener } from '../data/npcGardeners';
import {
  startWitchGardenQuest,
  startPickledOnionsPhase,
  deliverPickledOnions,
  getGardenCropsGrown,
  getWitchGardenStage,
  WITCH_GARDEN_STAGES,
} from '../data/questHandlers/witchGardenHandler';
import { magicManager } from './MagicManager';
import {
  isAltheaChoresActive,
  isAltheaChoresCompleted,
  isAltheaChoresDone,
  isTeaDelivered,
  areCookiesDelivered,
  markTeaDelivered,
  markCookiesDelivered,
  QUEST_ITEMS,
} from '../data/questHandlers/altheaChoresHandler';
import {
  isEstrangedSistersActive,
  isEstrangedSistersCompleted,
  getEstrangedSistersStage,
  deliverLetterToJuniper,
  deliverPhotoToJuniper,
  completeEstrangedSistersQuest,
  QUEST_STAGES as SISTERS_STAGES,
} from '../data/questHandlers/estrangedSistersHandler';
import { hasAllMaterials, deliverMaterials } from '../data/questHandlers/mushraWreathHandler';
import {
  consumeGhostOfferPending,
  hasMetGhost,
  setHasMetGhost,
  wasRudeToGhost,
  setWasRudeToGhost,
  completeGhostQuest,
  isGhostQuestStarted,
  advanceGhostQuestToHasBook,
  getGhostQuestStage,
} from '../data/questHandlers/ghostQueenHandler';
import { createQueenAvericiaaNPC } from './npcs/village/queenAvaricia';
import { createMordecaiWizardNPC } from './npcs/mine/mordecai';
import {
  WIZARD_TRIALS_MORDECAI_ID,
  hasRevealedYear,
  setHasRevealedYear,
  setBubblePopped,
} from '../data/questHandlers/mordecaiTimebubbleHandler';
import {
  isGoddessOfEyesNpc,
  handleGoddessOfEyesActions,
} from '../data/questHandlers/goddessOfEyesHandler';

/**
 * Handle dialogue node changes and trigger associated actions
 * Handles:
 * - Friendship points (daily talk bonus on greeting)
 * - Seed pickup from seed keeper NPCs
 * - Dialogue-triggered cutscenes
 * - Recipe teaching from Mum
 */
export function handleDialogueAction(npcId: string, nodeId: string): string | void {
  // Award friendship points when dialogue starts (greeting node)
  if (nodeId === 'greeting') {
    handleFriendshipTalk(npcId);
  }

  // Check for dialogue-triggered cutscenes
  const triggeredCutscene = cutsceneManager.checkAndTriggerCutscenes({
    npcId,
    nodeId,
  });

  if (triggeredCutscene) {
    debugLog('dialogueHandlers', `Triggered cutscene from dialogue: ${triggeredCutscene}`);
  }

  if (nodeId === NIGEL_SHOP_NODE) {
    eventBus.emit(GameEvent.NPC_SHOP_OPENED, { shopId: NIGELS_SHOP_ID });
  }
  if (nodeId === MR_BERNARDS_SHOP_NODE) {
    eventBus.emit(GameEvent.NPC_SHOP_OPENED, { shopId: MR_BERNARDS_SHOP_ID });
  }
  const nigelReply = handleNigelGreeting(npcId, nodeId) ?? handleNigelUpgrade(nodeId);
  if (nigelReply) return nigelReply;

  // Handle seed pickup from seed shed NPCs
  if (npcId.startsWith('seed_keeper_')) {
    handleSeedPickup(nodeId);
  }

  if (npcId === 'mum_kitchen') {
    if (nodeId === 'tiny_wreath_accept') startTinyWreathLesson();
    if (nodeId === 'picture_accept') startPaintingLesson();
    if (nodeId === 'picture_check' && finishPaintingLesson()) return 'picture_finished';
  }

  // Handle recipe teaching and quest actions from Mum
  if (npcId.includes('mum')) {
    handleRecipeTeaching(nodeId);
    const redirect = handleMumQuestActions(nodeId);
    if (redirect) return redirect;
    if (npcId === 'mum_kitchen') {
      const teaAcknowledgement = getMumTeaAcknowledgement(nodeId);
      if (teaAcknowledgement) return teaAcknowledgement;
    }
  }

  // Handle Althea's chores quest (NPC id is 'old_woman_knitting', not 'althea')
  if (npcId.includes('old_woman')) {
    const redirect = handleAltheaQuestItems(nodeId);
    if (redirect) return redirect;
  }

  // Handle Spring Periwinkle's melon granita recipe (taught after cooking course is complete)
  if (npcId === 'spring_periwinkle') {
    handleSpringPeriwinkleActions(nodeId);
  }

  // Handle fairy quest actions (Morgan and Stella attracted to fairy bluebells)
  if (npcId.startsWith('fairy_attracted_')) {
    handleFairyQuestActions(npcId, nodeId);
  }

  // Handle Elias's gardening quest and fairy bluebells quest
  if (npcId === 'village_elder') {
    const redirect = handleEliasQuestActions(nodeId);
    if (redirect) return redirect;
  }

  // Handle witch garden quest
  if (npcId === 'witch') {
    const redirect = handleWitchQuestActions(nodeId);
    if (redirect) return redirect;
  }

  // Handle Mr Fox's picnic quest (shopkeeper NPC)
  if (npcId.includes('shopkeeper')) {
    const redirect = handleMrFoxPicnicActions(nodeId);
    if (redirect) return redirect;
  }

  // Handle Mushra's wreath workshop quest (village autumn NPC)
  if (npcId === 'village_mushra') {
    const redirect = handleMushraWreathActions(nodeId);
    if (redirect) return redirect;
  }

  // Handle Mushra book delivery for ghost queen quest — every Mushra instance
  // (forest, her shop, the autumn village workshop, and its seed-shed relocation)
  // offers the same "Do you know anything about Nevarre?" question.
  if (
    npcId === 'mushra' ||
    npcId.startsWith('mushra_') ||
    npcId === 'village_mushra' ||
    npcId === 'seed_shed_mushra'
  ) {
    const redirect = handleMushraGhostQuestActions(nodeId);
    if (redirect) return redirect;
  }

  // Handle NPC garden requests (gardeners in data/npcGardeners.ts)
  if (getGardener(npcId)) {
    const redirect = handleNpcGardenRequest(npcId, nodeId);
    if (redirect) return redirect;
  }

  // Handle Ghost Queen / Queen Avaricia quest
  if (npcId === 'ghost_queen') {
    const redirect = handleGhostQueenActions(nodeId);
    if (redirect) return redirect;
  }

  // Handle Mordecai's time bubble (Wizard Trials epilogue)
  if (npcId === WIZARD_TRIALS_MORDECAI_ID) {
    const redirect = handleMordecaiTimebubbleActions(nodeId);
    if (redirect) return redirect;
  }

  // Goddess of Eyes, the Magic Shop's keeper — first-visit vs returning greetings
  if (isGoddessOfEyesNpc(npcId)) {
    const redirect = handleGoddessOfEyesActions(nodeId);
    if (redirect) return redirect;
  }
}

/**
 * Handle friendship points for talking to an NPC
 */
function handleFriendshipTalk(npcId: string): void {
  const npc = npcManager.getNPCById(npcId);
  if (!npc) return;

  // Only award friendship to befriendable NPCs
  if (npc.friendshipConfig?.canBefriend === false) {
    return;
  }

  // Record the daily talk (awards points if not already talked today)
  friendshipManager.recordDailyTalk(npcId, npc);
}

/**
 * Handle NPC garden requests — the gardener dialogue flow from
 * data/npcGardeners.ts. On the hub node, a stranger is gently redirected;
 * selecting a requestable crop's confirmation node records the request.
 */
function handleNpcGardenRequest(npcId: string, nodeId: string): string | void {
  if (nodeId === 'garden_favour') {
    if (friendshipManager.getFriendshipTier(npcId) === 'stranger') {
      return 'garden_favour_stranger';
    }
    return;
  }

  if (nodeId.startsWith('garden_favour_') && nodeId !== 'garden_favour_stranger') {
    const cropId = nodeId.slice('garden_favour_'.length);
    npcGardenManager.setRequest(npcId, cropId);
    debugLog('dialogueHandlers', `NPC garden request: ${npcId} will plant ${cropId}`);
  }
}

/**
 * Handle seed pickup actions based on dialogue node ID
 */
function handleSeedPickup(nodeId: string): void {
  const seedActions: Record<string, { itemId: string; quantity: number }> = {
    take_radish: { itemId: 'seed_radish', quantity: 10 },
    take_tomato: { itemId: 'seed_tomato', quantity: 10 },
    take_salad: { itemId: 'seed_salad', quantity: 5 },
    take_corn: { itemId: 'seed_corn', quantity: 3 },
  };

  const action = seedActions[nodeId];
  if (action) {
    inventoryManager.addItem(action.itemId, action.quantity);
    const inventoryData = inventoryManager.getInventoryData();
    characterData.saveInventory(inventoryData.items, inventoryData.tools);
    debugLog('dialogueHandlers', `Added ${action.quantity}x ${action.itemId} to inventory`);
  }
}

/**
 * Teach Melon Granita once the player reaches Spring Periwinkle's recipe-offer node
 * (only reachable once the cooking course is complete — see her dialogue definition)
 */
function handleSpringPeriwinkleActions(nodeId: string): void {
  if (nodeId === 'melon_granita_offer') {
    if (cookingManager.teachRecipe('melon_granita', 'spring_periwinkle')) {
      debugLog('dialogueHandlers', '🍈 Spring Periwinkle taught you how to make Melon Granita!');
    }
  }
}

/**
 * Handle Althea's chores quest dialogue redirects and item delivery
 */
function handleAltheaQuestItems(nodeId: string): string | void {
  // Auto-redirect greeting based on quest stage and delivery state
  if (nodeId === 'greeting') {
    // Chores quest redirects take priority
    if (isAltheaChoresDone()) return 'chores_complete_intro';
    if (isAltheaChoresActive()) {
      const teaDone = isTeaDelivered();
      const cookiesDone = areCookiesDelivered();
      if (teaDone && cookiesDone) return 'chores_progress_items_done';
      if (teaDone) return 'chores_progress_need_cookies';
      if (cookiesDone) return 'chores_progress_need_tea';
      return 'chores_progress';
    }
    // Estranged sisters quest redirects (after chores are complete)
    const sistersStage = getEstrangedSistersStage();
    if (sistersStage === SISTERS_STAGES.LETTER_GIVEN) return 'sisters_awaiting_delivery';
    if (sistersStage === SISTERS_STAGES.PHOTO_NEEDED) return 'sisters_awaiting_photo';
    if (sistersStage === SISTERS_STAGES.PHOTO_DELIVERED) return 'sisters_awaiting_meeting';
    // Althea's chores complete but estranged sisters not yet started — show the post-chores prompt
    if (
      isAltheaChoresCompleted() &&
      !isEstrangedSistersActive() &&
      !isEstrangedSistersCompleted()
    ) {
      return 'post_chores_reminder';
    }
    return;
  }

  // Teach Apple Cobbler once player has completed the cooking course and it's autumn
  if (nodeId === 'apple_cobbler_offer') {
    if (cookingManager.teachRecipe('apple_cobbler', 'old_woman_knitting')) {
      debugLog('dialogueHandlers', '🥧 Althea taught you how to make Apple Cobbler!');
    }
    return;
  }

  // Estranged sisters: player agrees to help Althea to the ruins — complete quest and trigger cutscene
  if (nodeId === 'sisters_help_confirm') {
    completeEstrangedSistersQuest();
    cutsceneManager.startCutscene('estranged_sisters_reunion');
    return;
  }

  // Grant feather duster when accepting quest
  if (nodeId === 'chores_accept') {
    if (!inventoryManager.hasItem('tool_feather_duster')) {
      inventoryManager.addItem('tool_feather_duster', 1);
      const inv = inventoryManager.getInventoryData();
      characterData.saveInventory(inv.items, inv.tools);
      debugLog('dialogueHandlers', '🪶 Althea gave you the feather duster!');
    }
    return;
  }

  // Deliver tea
  if (nodeId === 'chores_deliver_tea') {
    if (isTeaDelivered()) return 'chores_tea_done';
    if (inventoryManager.hasItem(QUEST_ITEMS.TEA)) {
      inventoryManager.removeItem(QUEST_ITEMS.TEA, 1);
      const inv = inventoryManager.getInventoryData();
      characterData.saveInventory(inv.items, inv.tools);
      markTeaDelivered();
      debugLog('dialogueHandlers', '🍵 Tea delivered to Althea!');
      return 'chores_tea_accepted';
    }
    return 'chores_no_tea';
  }

  // Deliver cookies
  if (nodeId === 'chores_deliver_cookies') {
    if (areCookiesDelivered()) return 'chores_cookies_done';
    if (inventoryManager.hasItem(QUEST_ITEMS.COOKIES)) {
      inventoryManager.removeItem(QUEST_ITEMS.COOKIES, 1);
      const inv = inventoryManager.getInventoryData();
      characterData.saveInventory(inv.items, inv.tools);
      markCookiesDelivered();
      debugLog('dialogueHandlers', '🍪 Cookies delivered to Althea!');
      return 'chores_cookies_accepted';
    }
    return 'chores_no_cookies';
  }
}

/**
 * Handle witch garden quest actions
 * - Starts quest when player accepts the garden challenge
 * - Redirects greeting to garden progress when quest is active
 */
function handleWitchQuestActions(nodeId: string): string | void {
  // Mark journeyman congratulations as received when player sees it
  if (nodeId === 'journeyman_congrats') {
    magicManager.setWitchCongratsReceived();
    return;
  }

  // Start the quest when accepting via dialogue
  if (nodeId === 'apprentice_accepted') {
    startWitchGardenQuest();
    return;
  }

  // Teach pickled onions recipe and start that phase
  if (nodeId === 'garden_complete_accept') {
    cookingManager.unlockRecipe('pickled_onions');
    startPickledOnionsPhase();
    debugLog('dialogueHandlers', 'Witch taught pickled onions recipe');
    return;
  }

  // Deliver pickled onions
  if (nodeId === 'pickled_onions_deliver') {
    if (inventoryManager.hasItem('food_pickled_onions')) {
      inventoryManager.removeItem('food_pickled_onions', 1);
      const inv = inventoryManager.getInventoryData();
      characterData.saveInventory(inv.items, inv.tools);
      deliverPickledOnions();
      magicManager.unlockMagicBook();
      debugLog('dialogueHandlers', '🧅 Pickled onions delivered to the witch!');
      return 'pickled_onions_delivered';
    }
    return 'pickled_onions_not_ready';
  }

  // Estranged sisters: deliver letter to Juniper via dialogue
  if (nodeId === 'sisters_letter_offer') {
    return deliverLetterToJuniper();
  }

  // Estranged sisters: deliver photo to Juniper via dialogue
  if (nodeId === 'sisters_photo_offer') {
    return deliverPhotoToJuniper();
  }

  // When the quest is active, the witch proactively comments on progress
  // instead of showing her normal greeting
  if (nodeId === 'greeting') {
    // Estranged sisters: if awaiting photo, show reminder greeting
    const sistersStage = getEstrangedSistersStage();
    if (sistersStage === SISTERS_STAGES.PHOTO_NEEDED) return 'sisters_awaiting_photo_reminder';

    const stage = getWitchGardenStage();

    // No quest yet — first visit shows a more guarded greeting
    if (stage === WITCH_GARDEN_STAGES.NOT_STARTED) {
      if (friendshipManager.getFriendshipTier('witch') === 'stranger') return 'first_greeting';
      return;
    }

    // Quest complete — check if witch needs to congratulate level-up
    if (stage >= WITCH_GARDEN_STAGES.COMPLETED) {
      if (magicManager.getCurrentLevel() !== 'novice' && !magicManager.hasReceivedWitchCongrats()) {
        return 'journeyman_congrats';
      }
      return; // Normal greeting
    }

    // Pickled onions phase — remind player
    if (stage === WITCH_GARDEN_STAGES.PICKLED_ONIONS) {
      return 'pickled_onions_waiting';
    }

    // Garden phase complete — show congratulations
    if (stage === WITCH_GARDEN_STAGES.GARDEN_COMPLETE) {
      return 'garden_complete';
    }

    // Quest active — show progress based on unique crops harvested
    const cropsGrown = getGardenCropsGrown().length;
    if (cropsGrown >= 2) return 'garden_progress_2';
    if (cropsGrown >= 1) return 'garden_progress_1';
    return 'garden_progress_0';
  }
}

/**
 * Handle recipe teaching from Mum based on dialogue node ID
 */
function handleRecipeTeaching(nodeId: string): void {
  // Unlock recipe book when Mum starts teaching cooking
  // Use cookingManager as the single source of truth for cooking state
  if (nodeId === 'teach_cooking' && !cookingManager.isRecipeBookUnlocked()) {
    cookingManager.unlockRecipeBook();
    debugLog('dialogueHandlers', '📖 Recipe book unlocked! You can now access it with B key.');
  }

  // Remember the directions; hearing them does not complete the lesson.
  if (nodeId === 'fireplace_intro') rememberActivityLead('cooking');

  // Unlock the Cookbook in the village shop when Mum explains how to learn more recipes
  if (nodeId === 'learn_more_recipes' && !cookingManager.isCookbookShopUnlocked()) {
    cookingManager.unlockCookbookShop();
    debugLog('dialogueHandlers', '📚 Cookbook unlocked in the village shop!');
  }

  // Map dialogue nodes to recipe IDs
  const recipeNodes: Record<string, string> = {
    learn_spaghetti: 'spaghetti_meat_sauce',
    learn_crepes: 'crepes',
    learn_marzipan: 'marzipan_chocolates',
    learn_ice_cream: 'vanilla_ice_cream',
    learn_bread: 'bread',
    learn_biscuits: 'cookies',
    learn_chocolate_cake: 'chocolate_cake',
    learn_potato_pizza: 'potato_pizza',
    learn_roast_dinner: 'roast_dinner',
    learn_corn_flour: 'corn_flour',
    learn_corn_bread: 'corn_bread',
    learn_pumpkin_pie: 'pumpkin_pie',
  };

  const recipeId = recipeNodes[nodeId];
  if (recipeId) {
    const result = cookingManager.unlockRecipe(recipeId);
    if (result) {
      debugLog('dialogueHandlers', `✅ Mum taught you how to make: ${recipeId}`);
    } else {
      debugLog('dialogueHandlers', `❌ Failed to unlock recipe: ${recipeId}`);
    }
  }

  // Mum gifts her sourdough starter when teaching bread (one-time; node hidden after recipe unlock)
  if (nodeId === 'learn_bread') {
    inventoryManager.addItem('sourdough', 1);
    const inventoryData = inventoryManager.getInventoryData();
    characterData.saveInventory(inventoryData.items, inventoryData.tools);
    debugLog('dialogueHandlers', '🍞 Mum gave you her Sourdough Starter!');
  }
}

/**
 * Handle fairy quest actions (Morgan and Stella attracted to fairy bluebells)
 * - Starts quest on first meeting
 * - Gives replacement potion if player doesn't have one and is Good Friends
 */
function handleFairyQuestActions(npcId: string, nodeId: string): void {
  // Determine which fairy from the NPC ID
  const fairyName: 'morgan' | 'stella' = npcId.includes('morgan') ? 'morgan' : 'stella';

  // Start quest on first meeting with either fairy
  if (nodeId === 'first_meeting') {
    startFairyQueenQuest(fairyName);
    debugLog('dialogueHandlers', `🧚 Started Fairy Queen quest - met ${fairyName}!`);
  }

  // Fairy gives Fairy Form Potion when reaching Good Friends
  if (nodeId === 'potion_accept') {
    inventoryManager.addItem('potion_fairy_form', 1);
    const inventoryData = inventoryManager.getInventoryData();
    characterData.saveInventory(inventoryData.items, inventoryData.tools);
    markPotionReceived();
    debugLog('dialogueHandlers', `🧚 ${fairyName} gave Fairy Form Potion!`);
  }

  // Give replacement potion when player requests one (Good Friends only)
  if (nodeId === 'potion_request') {
    const hasPotion = inventoryManager.hasItem('potion_fairy_form');
    if (!hasPotion) {
      inventoryManager.addItem('potion_fairy_form', 1);
      const inventoryData = inventoryManager.getInventoryData();
      characterData.saveInventory(inventoryData.items, inventoryData.tools);
      debugLog('dialogueHandlers', `🧪 ${npcId} gave you another Fairy Form Potion!`);
    } else {
      debugLog('dialogueHandlers', `Player already has Fairy Form Potion`);
    }
  }
}

/**
 * Handle Elias's quest actions
 * - Gardening quest: decline, accept, seasonal tasks
 * - Fairy Bluebells quest: accept
 */
function handleEliasQuestActions(nodeId: string): string | void {
  // Auto-redirect to quest check when greeting Elias with an active quest
  // We compute the final destination here rather than returning 'garden_task_check' and
  // relying on a second redirect, because UnifiedDialogueBox ignores the return value of
  // the second onNodeChange call (so garden_task_check's own redirects are swallowed).
  if (nodeId === 'greeting' && isGardeningQuestActive()) {
    // If no current task, try to assign one for the current season
    if (!getCurrentSeasonTask()) {
      const availableTask = getAvailableSeasonTask();
      if (availableTask) {
        // Assign the seasonal task and give seeds if this is the first time
        const seeds = assignSeasonTask(availableTask);
        if (seeds) {
          for (const seed of seeds) {
            inventoryManager.addItem(seed.itemId, seed.quantity);
          }
          const inventoryData = inventoryManager.getInventoryData();
          characterData.saveInventory(inventoryData.items, inventoryData.tools);
          debugLog(
            'dialogueHandlers',
            `🌱 Elias gave seeds for new ${availableTask} task:`,
            seeds.map((s) => `${s.quantity}x ${s.itemId}`).join(', ')
          );
        }
      } else if (isWinter()) {
        return 'garden_winter_wait';
      } else {
        // Current season's task is already completed — wait for next season
        return 'garden_wait_next_season';
      }
    }
    return 'garden_task_check';
  }

  // Player declined the garden offer - mark as offered for future "Help with garden?" option
  if (nodeId === 'garden_decline') {
    setQuestOffered();
    debugLog(
      'dialogueHandlers',
      '🌱 Player declined garden quest - offer will appear in future visits'
    );
  }

  // Player accepted the garden quest
  if (nodeId === 'garden_accept') {
    startGardeningQuest();
    debugLog('dialogueHandlers', '🌱 Gardening quest started!');
  }

  // Route to seasonal task and give seeds
  if (nodeId === 'garden_seasonal_task') {
    const availableTask = getAvailableSeasonTask();

    if (availableTask) {
      const seeds = assignSeasonTask(availableTask);
      if (seeds) {
        // Grant seeds to player
        for (const seed of seeds) {
          inventoryManager.addItem(seed.itemId, seed.quantity);
        }
        const inventoryData = inventoryManager.getInventoryData();
        characterData.saveInventory(inventoryData.items, inventoryData.tools);

        debugLog(
          'dialogueHandlers',
          `🌱 Elias gave seeds for ${availableTask} task:`,
          seeds.map((s) => `${s.quantity}x ${s.itemId}`).join(', ')
        );
      }
    } else if (isWinter()) {
      debugLog('dialogueHandlers', '🌱 Winter - no tasks available');
    }
  }

  // Handle individual seasonal task nodes (for when dialogue routes directly)
  if (
    nodeId === 'garden_spring_task' ||
    nodeId === 'garden_summer_task' ||
    nodeId === 'garden_autumn_task'
  ) {
    const season = nodeId.replace('garden_', '').replace('_task', '') as
      | 'spring'
      | 'summer'
      | 'autumn';

    // Only assign and give seeds if we don't already have a task active
    if (!getCurrentSeasonTask()) {
      const seeds = assignSeasonTask(season);
      if (seeds) {
        for (const seed of seeds) {
          inventoryManager.addItem(seed.itemId, seed.quantity);
        }
        const inventoryData = inventoryManager.getInventoryData();
        characterData.saveInventory(inventoryData.items, inventoryData.tools);

        debugLog(
          'dialogueHandlers',
          `🌱 Elias gave seeds for ${season} task:`,
          seeds.map((s) => `${s.quantity}x ${s.itemId}`).join(', ')
        );
      }
    }
  }

  // Handle task check - if quest is active but no current task, assign one for the current season
  // This handles the case where player accepted in winter and is now checking in a different season
  // If the current season's task is already done, redirect to "wait for next season" message
  if (nodeId === 'garden_task_check') {
    if (isGardeningQuestActive() && !getCurrentSeasonTask()) {
      const availableTask = getAvailableSeasonTask();
      if (availableTask) {
        const seeds = assignSeasonTask(availableTask);
        if (seeds) {
          for (const seed of seeds) {
            inventoryManager.addItem(seed.itemId, seed.quantity);
          }
          const inventoryData = inventoryManager.getInventoryData();
          characterData.saveInventory(inventoryData.items, inventoryData.tools);

          debugLog(
            'dialogueHandlers',
            `🌱 Elias gave seeds for new ${availableTask} task:`,
            seeds.map((s) => `${s.quantity}x ${s.itemId}`).join(', ')
          );
        }
      } else if (isWinter()) {
        // Winter - no tasks available
        return 'garden_winter_wait';
      } else {
        // Season's task already done - tell player to come back next season
        return 'garden_wait_next_season';
      }
    }
  }

  // Player wants to deliver a crop via dialogue
  if (nodeId === 'garden_deliver_crop') {
    if (isGardeningQuestActive()) {
      // Use current task if set, otherwise check the current season directly
      const task = getCurrentSeasonTask() || getAvailableSeasonTask();

      if (task === 'spring' || task === 'summer') {
        // Look for any crop in inventory
        const inventoryData = inventoryManager.getInventoryData();
        const cropItem = inventoryData.items.find(
          (item) => item.itemId.startsWith('crop_') && item.quantity > 0
        );

        if (cropItem) {
          inventoryManager.removeItem(cropItem.itemId, 1);
          const invData = inventoryManager.getInventoryData();
          characterData.saveInventory(invData.items, invData.tools);
          markSeasonCompleted(task);
          friendshipManager.addPoints(
            'village_elder',
            100,
            `gardening quest: ${task} crop delivered via dialogue`
          );
          debugLog(
            'dialogueHandlers',
            `🌱 Elias accepts your ${cropItem.itemId} for ${task} task!`
          );
          return 'garden_task_complete';
        }
      }

      if (task === 'autumn') {
        // Look for honey in inventory
        const inventoryData = inventoryManager.getInventoryData();
        const honeyItem = inventoryData.items.find(
          (item) => item.itemId === 'honey' && item.quantity > 0
        );

        if (honeyItem) {
          inventoryManager.removeItem('honey', 1);
          const invData = inventoryManager.getInventoryData();
          characterData.saveInventory(invData.items, invData.tools);
          // Autumn is always the final seasonal task — check spring/summer BEFORE
          // marking autumn complete (markSeasonCompleted already triggers the
          // quest-completion check/chain-advance internally; checking here avoids
          // calling that a second time and racing its async stage transition).
          const isFinalSeason = hasCompletedSeason('spring') && hasCompletedSeason('summer');
          markSeasonCompleted('autumn');
          friendshipManager.addPoints(
            'village_elder',
            100,
            'gardening quest: autumn honey delivered via dialogue'
          );
          debugLog('dialogueHandlers', '🍯 Elias accepts your honey for autumn task!');
          // Route to the one-time wrap-up node instead of the "come back next
          // season" loop, which would otherwise imply the tutorial continues
          // indefinitely (see garden_quest_complete).
          return isFinalSeason ? 'garden_quest_complete' : 'garden_task_complete';
        }
      }

      // Player doesn't have the right items
      debugLog('dialogueHandlers', '🌱 Player has no matching crops/honey to deliver');
      return 'garden_no_crop';
    }
  }

  // Player accepted the Fairy Bluebells quest
  if (nodeId === 'fairy_bluebells_accept') {
    startFairyBluebellsQuest();
    debugLog('dialogueHandlers', '🔔 Fairy Bluebells quest started!');
  }

  // Player asked Elias for more sunflower seeds - capped to once per Spring
  if (nodeId === 'sunflower_seed_request') {
    if (friendshipManager.hasReceivedSeasonalGift('village_elder', 'sunflower_seeds')) {
      return 'sunflower_seed_already_given';
    }

    inventoryManager.addItem('seed_sunflower', 3);
    const inventoryData = inventoryManager.getInventoryData();
    characterData.saveInventory(inventoryData.items, inventoryData.tools);
    friendshipManager.markSeasonalGiftReceived('village_elder', 'sunflower_seeds');
    debugLog('dialogueHandlers', '🌻 Elias gave 3 more sunflower seeds for spring');
  }
}

/**
 * Handle Mr Fox's Picnic quest dialogue actions and greeting redirects
 */
function handleMrFoxPicnicActions(nodeId: string): string | void {
  // Redirect greeting to the appropriate quest node based on current stage
  if (nodeId === 'greeting') {
    // Proximity auto-trigger: open the offer node directly
    if (consumeProximityOfferPending()) return 'mfp_offer';

    if (isMrFoxPicnicAtStage('blanket_obtained')) {
      return 'mfp_give_blanket';
    }
    if (isMrFoxPicnicAtStage('cooking_problem')) {
      return 'mfp_cooking_confession';
    }
    if (isMrFoxPicnicAtStage('give_basket')) {
      // Player has basket — check if it's full
      if (isBasketFull()) return 'mfp_give_basket';
      return 'mfp_basket_too_empty';
    }
  }

  // Starting the quest from the offer or predicament conversation
  if (nodeId === 'mfp_blanket_offer') {
    startMrFoxPicnic();
    eventChainManager.advanceToStage(MFP_QUEST_ID, 'ask_mum_blanket');
    debugLog(
      'dialogueHandlers',
      "[dialogueHandlers] 🦊 Mr Fox's Picnic quest started → ask_mum_blanket"
    );
  }

  // Player gives the blanket to Mr Fox
  if (nodeId === 'mfp_give_blanket') {
    handleBlanketGiven();
    debugLog('dialogueHandlers', '🧺 Blanket given to Mr Fox');
  }

  // Trigger the fox picnic cutscene when the basket is accepted
  if (nodeId === 'mfp_basket_accepted') {
    handleBasketGiven(); // Remove basket from inventory — returned empty on quest complete
    cutsceneManager.startCutscene('fox_picnic');
    debugLog('dialogueHandlers', '🎬 Fox picnic cutscene triggered');
  }

  // Teach Garden Salad once the player reaches Mr Fox's recipe-offer node
  if (nodeId === 'fox_garden_salad_offer') {
    if (cookingManager.teachRecipe('garden_salad', 'shopkeeper')) {
      debugLog('dialogueHandlers', '🥗 Mr Fox taught you how to make Garden Salad!');
    }
  }
}

/**
 * Handle Mr Fox's Picnic quest dialogue actions for Mum
 */
function handleMumQuestActions(nodeId: string): string | void {
  // Redirect Mum's greeting to the appropriate quest node based on current stage
  if (nodeId === 'greeting') {
    if (isMrFoxPicnicAtStage('ask_mum_blanket')) return 'mfp_blanket_ask';
    if (isMrFoxPicnicAtStage('ask_mum_food')) return 'mfp_food_ask';
  }

  // Player agrees to tidy the shed — advance to shed_cleaning stage
  if (nodeId === 'mfp_blanket_agreed') {
    eventChainManager.advanceToStage(MFP_QUEST_ID, 'shed_cleaning');
    debugLog('dialogueHandlers', '🧹 Mum sent player to seed shed — advancing to shed_cleaning');
  }

  // Player asks Mum to help with food — advance to filling_basket stage
  // (the stage handler will spawn the picnic basket as a placed item)
  if (nodeId === 'mfp_food_agreed') {
    eventChainManager.advanceToStage(MFP_QUEST_ID, 'filling_basket');
    debugLog('dialogueHandlers', '🍱 Mum helping with food — advancing to filling_basket');
  }
}

/**
 * Handle Mushra's wreath workshop quest actions (village Mushra NPC during autumn)
 */
function handleMushraWreathActions(nodeId: string): string | void {
  // Player clicks "Here are the materials!" — check if all items are present
  if (nodeId === 'wreath_deliver_materials') {
    if (hasAllMaterials()) {
      deliverMaterials();
      debugLog('dialogueHandlers', '🌿 Wreath materials delivered — advancing to hanging stage');
      return 'wreath_materials_accepted';
    } else {
      return 'wreath_materials_missing';
    }
  }
}

/**
 * Handle Mushra's history book delivery for the ghost queen quest.
 * Uses the same pattern as Althea chores: empty pass-through node → handler gives item + advances quest.
 */
function handleMushraGhostQuestActions(nodeId: string): string | void {
  if (nodeId === 'mushra_nevarre_book_given') {
    // Gate the stage advance on quest stage, not item possession — a DevTools event
    // chain reset clears currentStageId back to 'searching' without touching
    // inventory, so a player who already held the book (from before the reset)
    // would otherwise never re-advance past 'searching' on this node firing again.
    if (getGhostQuestStage() === 'searching') {
      if (!inventoryManager.hasItem('history_book')) {
        inventoryManager.addItem('history_book', 1);
        const inv = inventoryManager.getInventoryData();
        characterData.saveInventory(inv.items, inv.tools);
      }
      advanceGhostQuestToHasBook();
      debugLog('dialogueHandlers', '📖 History book given by Mushra');
    }
    return 'mushra_nevarre_book_accepted';
  }
}

/**
 * Handle Ghost Queen / Queen Avaricia dialogue actions.
 *
 * Responsibilities:
 * - Redirect "greeting" to ghost_intro or ghost_back_again when proximity offer is pending
 * - Complete the quest and swap NPC when player delivers the history book
 */
function handleGhostQueenActions(nodeId: string): string | void {
  // Proximity trigger fired — redirect greeting to the appropriate intro node
  if (nodeId === 'greeting' && !isGhostQuestStarted()) {
    // Always redirect away from greeting before the quest starts —
    // whether triggered by proximity or by manual interaction.
    // consumeGhostOfferPending is called to clear the flag if set.
    consumeGhostOfferPending();
    if (wasRudeToGhost()) {
      return 'ghost_rude_revisit';
    } else if (hasMetGhost()) {
      return 'ghost_back_again';
    } else {
      setHasMetGhost();
      return 'ghost_intro';
    }
  }

  // Player picked the rude response and dead-ended the conversation —
  // remember it so the next visit opens with ghost_rude_revisit instead
  // of the normal ghost_back_again greeting.
  if (nodeId === 'ghost_rude_end') {
    setWasRudeToGhost();
  }

  // Player hands over the history book — remove from inventory and redirect to reading scene
  if (nodeId === 'ghost_deliver_book') {
    inventoryManager.removeItem('history_book', 1);
    const inv = inventoryManager.getInventoryData();
    characterData.saveInventory(inv.items, inv.tools);
    debugLog('dialogueHandlers', '📖 History book delivered to ghost');
    return 'ghost_deliver';
  }

  // Player selected "Thank you." after ghost gives shadow essence — complete quest
  if (nodeId === 'ghost_reward') {
    completeGhostQuest();
    // Swap invisible ghost → visible Queen Avaricia in-place
    npcManager.removeDynamicNPC('ghost_queen');
    npcManager.addDynamicNPC(createQueenAvericiaaNPC());
    debugLog('dialogueHandlers', '👑 Ghost → Queen Avaricia NPC swap complete');
  }
}

/**
 * Handle Mordecai's time bubble dialogue actions (Wizard Trials epilogue).
 *
 * Responsibilities:
 * - Redirect "greeting" to the reveal conversation (first time) or the chat hub
 *   (every time after) once Mordecai has been freed
 * - Swap the sleeping bubble for the freed Mordecai NPC when the player pops it
 * - Remember once the reveal conversation ("what year is it?!") has played out
 */
function handleMordecaiTimebubbleActions(nodeId: string): string | void {
  if (nodeId === 'greeting') {
    return hasRevealedYear() ? 'mordecai_chat_hub' : 'mordecai_reveal_intro';
  }

  // Player chose "Pop the bubble" — swap the sleeping bubble for freed Mordecai
  if (nodeId === 'bubble_popped') {
    setBubblePopped();
    npcManager.removeDynamicNPC(WIZARD_TRIALS_MORDECAI_ID);
    npcManager.addDynamicNPC(createMordecaiWizardNPC());
    debugLog('dialogueHandlers', '🫧 Time bubble popped — Mordecai freed');
  }

  // Reveal conversation concluded — never show it again
  if (nodeId === 'mordecai_reveal_end') {
    setHasRevealedYear();
  }
}
