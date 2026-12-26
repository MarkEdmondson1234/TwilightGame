/**
 * Automated NPC Dialogue Tree Integrity Checks
 *
 * Walks every registered NPC factory across `utils/npcs/**` and verifies:
 * 1. Every exported `create*` NPC factory in `utils/npcs/**` is exercised here.
 * 2. Every non-empty `nextId` on a dialogue response resolves to a node `id` on that NPC.
 * 3. Every referenced item ID (`givesItems`, `requiredItem`, `hiddenIfHasItem`,
 *    `dailyResource.itemId`, and Nigel's `PICKAXE_UPGRADES`) exists in `ITEMS`.
 * 4. Every referenced recipe ID exists in `RECIPES`.
 * 5. Every referenced quest/chain/flag ID is a known YAML event chain, code-defined
 *    mini-lesson / Lava Leap stage quest, or an explicitly documented dialogue-only flag.
 * 6. No node or response sets `requiredQuestStage` / `maxQuestStage` without `requiredQuest`
 *    (`services/dialogueService.ts` only evaluates stage bounds inside `if (x.requiredQuest)`).
 */

/** @vitest-environment node */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { DialogueNode, DialogueResponse, NPC, Position } from '../types';
import { ITEMS } from '../data/items';
import { RECIPES } from '../data/recipes';
import { loadAllEventChains } from '../utils/eventChainLoader';
import { TINY_WREATH_LESSON } from '../utils/tinyWreathLesson';
import { PAINTING_LESSON } from '../utils/paintingLesson';
import { COURSES, type CourseId } from '../minigames/lava-leap/courses';
import { stageQuest } from '../maps/lava/levels';

import { createCowNPC } from '../utils/npcs/farmNPCs';
import { createGoddessOfEyesNPC, GODDESS_OF_EYES_ID } from '../utils/npcs/goddessOfEyes';
import { createMumNPC } from '../utils/npcs/homeNPCs';
import { createMrBernardsNPC } from '../utils/npcs/mrBernards';
import { createShellaNPC, createShellaAsleepNPC } from '../utils/npcs/seaSideNPCs';
import { createBunnyflyNPC } from '../utils/npcs/forest/bunnyfly';
import { createChillBearNPC, createChillBearAtHomeNPC } from '../utils/npcs/forest/chillBear';
import { createDaveadNPC } from '../utils/npcs/forest/davead';
import { createDeerNPC } from '../utils/npcs/forest/deer';
import { createEugeneNPC, createEugeneNightNPC } from '../utils/npcs/forest/eugene';
import { createMorganNPC } from '../utils/npcs/forest/morgan';
import { createMotherSeaNPC } from '../utils/npcs/forest/motherSea';
import {
  createMushraNPC,
  createMushraShopNPC,
  createVillageMushraNPC,
  createSeedShedMushraNPC,
} from '../utils/npcs/forest/mushra';
import { createPossumNPC } from '../utils/npcs/forest/possum';
import { createProfessorBirdimenNPC } from '../utils/npcs/forest/professorBirdimen';
import { createPuffleNPC } from '../utils/npcs/forest/puffle';
import { createSparrowNPC } from '../utils/npcs/forest/sparrow';
import { createStellaNPC } from '../utils/npcs/forest/stella';
import { createSuffleNPC } from '../utils/npcs/forest/suffle';
import { createUmbraWolfNPC } from '../utils/npcs/forest/umbraWolf';
import { createWitchWolfNPC } from '../utils/npcs/forest/witchWolf';
import { CREATURES, createMineCreature, type CreatureKind } from '../utils/npcs/mine/creatures';
import { createGoblinNPC } from '../utils/npcs/mine/goblin';
import { createKingLavaFrogNPC } from '../utils/npcs/mine/kingLavaFrog';
import { createLavaFrogWorkerNPC } from '../utils/npcs/mine/lavaFrogWorker';
import { createLavaLeapGuide } from '../utils/npcs/mine/lavaLeapGuide';
import { createTimeBubbleNPC, createMordecaiWizardNPC } from '../utils/npcs/mine/mordecai';
import { createNigelNPC, createNigelNightNPC } from '../utils/npcs/mine/nigel';
import { PICKAXE_UPGRADES } from '../utils/npcs/mine/nigelPickaxes';
import { createCatNPC } from '../utils/npcs/village/cat';
import { createDogNPC } from '../utils/npcs/village/dog';
import { createDuckNPC } from '../utils/npcs/village/duck';
import { createKittenNPC, createHomeKittenNPC } from '../utils/npcs/village/kitten';
import { createOldWomanKnittingNPC } from '../utils/npcs/village/oldWomanKnitting';
import { createGhostNPC, createQueenAvericiaaNPC } from '../utils/npcs/village/queenAvaricia';
import { createShopkeeperNPC } from '../utils/npcs/village/shopkeeper';
import { createSpringPeriwinkleNPC } from '../utils/npcs/village/springPeriwinkle';
import { createVillageChildNPC } from '../utils/npcs/village/villageChild';
import { createVillageElderNPC } from '../utils/npcs/village/villageElder';

const POS: Position = { x: 5, y: 5 };
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Intentional dialogue-only progression / small-talk rotation flags stored in
 * `GameState.quests` (`startsQuest` / `setsQuestStage`) without a standalone YAML
 * event chain or quest handler file. Document any new dialogue-only flag here.
 */
export const DIALOGUE_ONLY_QUEST_FLAGS = new Set<string>([
  'fox_asked_evolution', // Mr Fox lore unlock gate (utils/npcs/village/shopkeeper.ts)
  'fox_asked_standing', // Mr Fox lore unlock gate (utils/npcs/village/shopkeeper.ts)
  'fox_chat_rotation', // Mr Fox 3-topic small-talk rotation counter (utils/npcs/village/shopkeeper.ts)
  'chill_bear_friendship', // Chill Bear tea-invitation progression flag (utils/npcs/forest/chillBear.ts)
]);

/**
 * Generic base helpers in `createNPC.ts` and runtime state-switching wrappers whose
 * underlying forms are already tested individually below.
 */
const EXEMPT_FACTORY_EXPORTS = new Set<string>([
  'createNPC',
  'createStaticNPC',
  'createWanderingNPC',
  'createGhostQueenNPC', // Delegates to createGhostNPC / createQueenAvericiaaNPC
  'createWizardTrialsMordecaiOrNull', // Delegates to createTimeBubbleNPC / createMordecaiWizardNPC
]);

interface ExercisedNPC {
  factoryName: string;
  label: string;
  npc: NPC;
}

function buildAllRegisteredNPCs(): ExercisedNPC[] {
  const creatureKinds = Object.keys(CREATURES) as CreatureKind[];
  const courseIds = Object.keys(COURSES) as CourseId[];

  return [
    { factoryName: 'createCowNPC', label: 'cow', npc: createCowNPC('cow', POS) },
    {
      factoryName: 'createGoddessOfEyesNPC',
      label: 'goddess_of_eyes',
      npc: createGoddessOfEyesNPC(GODDESS_OF_EYES_ID, POS),
    },
    { factoryName: 'createMumNPC', label: 'mum_kitchen', npc: createMumNPC('mum_kitchen', POS) },
    { factoryName: 'createMumNPC', label: 'mum_home', npc: createMumNPC('mum_home', POS) },
    { factoryName: 'createShellaNPC', label: 'shella', npc: createShellaNPC(POS) },
    {
      factoryName: 'createShellaAsleepNPC',
      label: 'shella_asleep',
      npc: createShellaAsleepNPC(POS),
    },
    {
      factoryName: 'createBunnyflyNPC',
      label: 'bunnyfly',
      npc: createBunnyflyNPC('bunnyfly', POS),
    },
    {
      factoryName: 'createChillBearNPC',
      label: 'chill_bear',
      npc: createChillBearNPC('chill_bear', POS),
    },
    {
      factoryName: 'createChillBearAtHomeNPC',
      label: 'chill_bear_home',
      npc: createChillBearAtHomeNPC('chill_bear_home', POS),
    },
    { factoryName: 'createDaveadNPC', label: 'davead', npc: createDaveadNPC('davead', POS) },
    { factoryName: 'createDeerNPC', label: 'deer', npc: createDeerNPC('deer', POS) },
    { factoryName: 'createEugeneNPC', label: 'eugene_day', npc: createEugeneNPC('eugene', POS) },
    {
      factoryName: 'createEugeneNightNPC',
      label: 'eugene_night',
      npc: createEugeneNightNPC('eugene_night', POS),
    },
    {
      factoryName: 'createMorganNPC',
      label: 'morgan',
      npc: createMorganNPC('fairy_attracted_morgan', POS),
    },
    { factoryName: 'createMotherSeaNPC', label: 'mother_sea', npc: createMotherSeaNPC(POS) },
    { factoryName: 'createMushraNPC', label: 'mushra', npc: createMushraNPC('mushra', POS) },
    {
      factoryName: 'createMushraShopNPC',
      label: 'mushra_shop',
      npc: createMushraShopNPC('mushra_shop', POS),
    },
    {
      factoryName: 'createVillageMushraNPC',
      label: 'village_mushra',
      npc: createVillageMushraNPC('village_mushra', POS),
    },
    {
      factoryName: 'createSeedShedMushraNPC',
      label: 'seed_shed_mushra',
      npc: createSeedShedMushraNPC('seed_shed_mushra', POS),
    },
    { factoryName: 'createPossumNPC', label: 'possum', npc: createPossumNPC('possum', POS) },
    {
      factoryName: 'createProfessorBirdimenNPC',
      label: 'professor_birdimen',
      npc: createProfessorBirdimenNPC('professor_birdimen', POS),
    },
    { factoryName: 'createPuffleNPC', label: 'puffle', npc: createPuffleNPC('puffle', POS) },
    { factoryName: 'createSparrowNPC', label: 'sparrow', npc: createSparrowNPC('sparrow', POS) },
    {
      factoryName: 'createStellaNPC',
      label: 'stella',
      npc: createStellaNPC('fairy_attracted_stella', POS),
    },
    { factoryName: 'createSuffleNPC', label: 'suffle', npc: createSuffleNPC('suffle', POS) },
    {
      factoryName: 'createUmbraWolfNPC',
      label: 'umbra_wolf',
      npc: createUmbraWolfNPC('umbra_wolf', POS),
    },
    { factoryName: 'createWitchWolfNPC', label: 'witch', npc: createWitchWolfNPC('witch', POS) },
    ...creatureKinds.map((kind) => ({
      factoryName: 'createMineCreature',
      label: `mine_creature_${kind}`,
      npc: createMineCreature(kind, `creature_${kind}`, POS),
    })),
    { factoryName: 'createGoblinNPC', label: 'goblin', npc: createGoblinNPC('goblin', POS) },
    {
      factoryName: 'createKingLavaFrogNPC',
      label: 'king_lava_frog',
      npc: createKingLavaFrogNPC('king_lava_frog', POS),
    },
    {
      factoryName: 'createLavaFrogWorkerNPC',
      label: 'lava_frog_worker',
      npc: createLavaFrogWorkerNPC('lava_frog_worker', POS),
    },
    ...courseIds.map((course) => ({
      factoryName: 'createLavaLeapGuide',
      label: `lava_leap_guide_${course}`,
      npc: createLavaLeapGuide(`guide_${course}`, POS, course),
    })),
    {
      factoryName: 'createTimeBubbleNPC',
      label: 'mordecai_bubble',
      npc: createTimeBubbleNPC(),
    },
    {
      factoryName: 'createMordecaiWizardNPC',
      label: 'mordecai_wizard',
      npc: createMordecaiWizardNPC(),
    },
    { factoryName: 'createNigelNPC', label: 'nigel_cave', npc: createNigelNPC(POS) },
    { factoryName: 'createNigelNightNPC', label: 'nigel_night', npc: createNigelNightNPC(POS) },
    { factoryName: 'createCatNPC', label: 'cat', npc: createCatNPC('cat', POS) },
    {
      factoryName: 'createDogNPC',
      label: 'dog',
      npc: createDogNPC('dog', POS, 'village_child'),
    },
    { factoryName: 'createDuckNPC', label: 'duck', npc: createDuckNPC('duck', POS) },
    { factoryName: 'createKittenNPC', label: 'kitten_well', npc: createKittenNPC('kitten', POS) },
    {
      factoryName: 'createHomeKittenNPC',
      label: 'kitten_home',
      npc: createHomeKittenNPC('home_kitten', POS),
    },
    {
      factoryName: 'createOldWomanKnittingNPC',
      label: 'old_woman_knitting',
      npc: createOldWomanKnittingNPC('old_woman_knitting', POS),
    },
    { factoryName: 'createGhostNPC', label: 'ghost_queen_ghost', npc: createGhostNPC() },
    {
      factoryName: 'createQueenAvericiaaNPC',
      label: 'ghost_queen_avaricia',
      npc: createQueenAvericiaaNPC(),
    },
    {
      factoryName: 'createShopkeeperNPC',
      label: 'shopkeeper',
      npc: createShopkeeperNPC('shopkeeper', POS),
    },
    {
      factoryName: 'createSpringPeriwinkleNPC',
      label: 'spring_periwinkle',
      npc: createSpringPeriwinkleNPC('spring_periwinkle', POS),
    },
    {
      factoryName: 'createVillageChildNPC',
      label: 'village_child',
      npc: createVillageChildNPC('village_child', POS),
    },
    {
      factoryName: 'createVillageElderNPC',
      label: 'village_elder',
      npc: createVillageElderNPC('village_elder', POS),
    },
    {
      factoryName: 'createMrBernardsNPC',
      label: 'mr_bernards',
      npc: createMrBernardsNPC(POS),
    },
  ];
}

function collectNpcFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) collectNpcFiles(full, out);
    else if (entry.name.endsWith('.ts')) out.push(full);
  }
  return out;
}

function collectQuestRefsFromNode(node: DialogueNode): Array<{ field: string; questId: string }> {
  const refs: Array<{ field: string; questId: string }> = [];
  if (node.requiredQuest) refs.push({ field: 'requiredQuest', questId: node.requiredQuest });
  if (node.hiddenIfQuestStarted) {
    refs.push({ field: 'hiddenIfQuestStarted', questId: node.hiddenIfQuestStarted });
  }
  if (node.hiddenIfQuestCompleted) {
    refs.push({ field: 'hiddenIfQuestCompleted', questId: node.hiddenIfQuestCompleted });
  }
  if (node.hiddenIfQuestAtMinStage) {
    refs.push({
      field: 'hiddenIfQuestAtMinStage.questId',
      questId: node.hiddenIfQuestAtMinStage.questId,
    });
  }
  if (node.hiddenIfQuestStageDaysElapsed) {
    refs.push({
      field: 'hiddenIfQuestStageDaysElapsed.questId',
      questId: node.hiddenIfQuestStageDaysElapsed.questId,
    });
  }
  return refs;
}

function collectQuestRefsFromResponse(
  response: DialogueResponse
): Array<{ field: string; questId: string }> {
  const refs: Array<{ field: string; questId: string }> = [];
  if (response.requiredQuest) {
    refs.push({ field: 'requiredQuest', questId: response.requiredQuest });
  }
  if (response.hiddenIfQuestStarted) {
    refs.push({ field: 'hiddenIfQuestStarted', questId: response.hiddenIfQuestStarted });
  }
  if (response.hiddenIfQuestCompleted) {
    refs.push({ field: 'hiddenIfQuestCompleted', questId: response.hiddenIfQuestCompleted });
  }
  if (response.hiddenIfQuestAtMinStage) {
    refs.push({
      field: 'hiddenIfQuestAtMinStage.questId',
      questId: response.hiddenIfQuestAtMinStage.questId,
    });
  }
  if (response.hiddenIfQuestStageDaysElapsed) {
    refs.push({
      field: 'hiddenIfQuestStageDaysElapsed.questId',
      questId: response.hiddenIfQuestStageDaysElapsed.questId,
    });
  }
  if (response.startsQuest) refs.push({ field: 'startsQuest', questId: response.startsQuest });
  if (response.advancesQuest) {
    refs.push({ field: 'advancesQuest', questId: response.advancesQuest });
  }
  if (response.completesQuest) {
    refs.push({ field: 'completesQuest', questId: response.completesQuest });
  }
  if (response.setsQuestStage) {
    refs.push({ field: 'setsQuestStage.questId', questId: response.setsQuestStage.questId });
  }
  return refs;
}

describe('NPC dialogue tree integrity across utils/npcs/**', () => {
  const exercised = buildAllRegisteredNPCs();

  it('exercises every exported create* NPC factory under utils/npcs/**', () => {
    const exercisedNames = new Set(exercised.map((entry) => entry.factoryName));
    const missingFactories: string[] = [];
    const npcFiles = collectNpcFiles(join(REPO_ROOT, 'utils/npcs'));

    for (const file of npcFiles) {
      const source = readFileSync(file, 'utf-8');
      const matches = source.matchAll(/export\s+function\s+(create\w+)\s*\(/g);
      for (const match of matches) {
        const fnName = match[1];
        if (!EXEMPT_FACTORY_EXPORTS.has(fnName) && !exercisedNames.has(fnName)) {
          missingFactories.push(`${relative(REPO_ROOT, file)}: ${fnName}`);
        }
      }
    }

    expect(
      missingFactories,
      'Register new NPC factories in buildAllRegisteredNPCs() in tests/npcDialogueIntegrity.test.ts'
    ).toEqual([]);
  });

  it('resolves every non-empty response nextId to an existing node id on that NPC', () => {
    const brokenLinks: string[] = [];

    for (const { label, npc } of exercised) {
      const nodeIds = new Set(npc.dialogue.map((node) => node.id));
      for (const node of npc.dialogue) {
        for (const response of node.responses ?? []) {
          if (response.nextId && !nodeIds.has(response.nextId)) {
            brokenLinks.push(
              `${label} (${npc.id}): node "${node.id}" response "${response.text}" -> missing nextId "${response.nextId}"`
            );
          }
        }
      }
    }

    expect(
      brokenLinks,
      'Every non-empty response.nextId must match a DialogueNode.id on the same NPC'
    ).toEqual([]);
  });

  it('references only valid item IDs in ITEMS and valid recipe IDs in RECIPES', () => {
    const missingItems: string[] = [];
    const missingRecipes: string[] = [];

    for (const { label, npc } of exercised) {
      if (npc.dailyResource && !ITEMS[npc.dailyResource.itemId]) {
        missingItems.push(
          `${label} (${npc.id}): dailyResource uses unknown itemId "${npc.dailyResource.itemId}"`
        );
      }

      for (const node of npc.dialogue) {
        for (const response of node.responses ?? []) {
          if (response.requiredItem && !ITEMS[response.requiredItem]) {
            missingItems.push(
              `${label} node "${node.id}": requiredItem "${response.requiredItem}" not in ITEMS`
            );
          }
          if (response.hiddenIfHasItem && !ITEMS[response.hiddenIfHasItem]) {
            missingItems.push(
              `${label} node "${node.id}": hiddenIfHasItem "${response.hiddenIfHasItem}" not in ITEMS`
            );
          }
          for (const gift of response.givesItems ?? []) {
            if (!ITEMS[gift.itemId]) {
              missingItems.push(
                `${label} node "${node.id}": givesItems itemId "${gift.itemId}" not in ITEMS`
              );
            }
          }

          const recipeRefs = [
            ['requiredRecipeUnlocked', response.requiredRecipeUnlocked],
            ['requiredRecipeMastered', response.requiredRecipeMastered],
            ['hiddenIfRecipeUnlocked', response.hiddenIfRecipeUnlocked],
            ['hiddenIfRecipeMastered', response.hiddenIfRecipeMastered],
          ] as const;
          for (const [field, recipeId] of recipeRefs) {
            if (recipeId && !RECIPES[recipeId]) {
              missingRecipes.push(
                `${label} node "${node.id}": ${field} "${recipeId}" not in RECIPES`
              );
            }
          }
        }
      }
    }

    for (const upgrade of PICKAXE_UPGRADES) {
      if (!ITEMS[upgrade.from]) {
        missingItems.push(`PICKAXE_UPGRADES.from "${upgrade.from}" not in ITEMS`);
      }
      if (!ITEMS[upgrade.to]) {
        missingItems.push(`PICKAXE_UPGRADES.to "${upgrade.to}" not in ITEMS`);
      }
      for (const mat of upgrade.materials) {
        if (!ITEMS[mat.itemId]) {
          missingItems.push(`PICKAXE_UPGRADES material "${mat.itemId}" not in ITEMS`);
        }
      }
    }

    expect(missingItems, 'Add missing items to data/items/<category>.ts or fix the typo').toEqual(
      []
    );
    expect(missingRecipes, 'Add missing recipes to data/recipes.ts or fix the typo').toEqual([]);
  });

  it('references only known YAML event chains, code-defined quests, or documented dialogue flags', () => {
    const knownQuestIds = new Set<string>([
      ...loadAllEventChains().map((chain) => chain.definition.id),
      TINY_WREATH_LESSON,
      PAINTING_LESSON,
      ...(Object.keys(COURSES) as CourseId[]).map((course) => stageQuest(course)),
      ...DIALOGUE_ONLY_QUEST_FLAGS,
    ]);

    const unknownQuests: string[] = [];
    const orphanedStageBounds: string[] = [];

    for (const { label, npc } of exercised) {
      for (const node of npc.dialogue) {
        for (const ref of collectQuestRefsFromNode(node)) {
          if (!knownQuestIds.has(ref.questId)) {
            unknownQuests.push(
              `${label} node "${node.id}": ${ref.field} references unknown quest/flag "${ref.questId}"`
            );
          }
        }

        if (
          !node.requiredQuest &&
          (node.requiredQuestStage !== undefined || node.maxQuestStage !== undefined)
        ) {
          orphanedStageBounds.push(
            `${label} node "${node.id}" sets requiredQuestStage/maxQuestStage without requiredQuest`
          );
        }

        for (const response of node.responses ?? []) {
          for (const ref of collectQuestRefsFromResponse(response)) {
            if (!knownQuestIds.has(ref.questId)) {
              unknownQuests.push(
                `${label} node "${node.id}" response "${response.text}": ${ref.field} references unknown quest/flag "${ref.questId}"`
              );
            }
          }

          if (
            !response.requiredQuest &&
            (response.requiredQuestStage !== undefined || response.maxQuestStage !== undefined)
          ) {
            orphanedStageBounds.push(
              `${label} node "${node.id}" response "${response.text}" sets requiredQuestStage/maxQuestStage without requiredQuest`
            );
          }
        }
      }
    }

    expect(
      unknownQuests,
      'Define a YAML chain in data/eventChains/, import the quest constant, or document an intentional dialogue-only flag in DIALOGUE_ONLY_QUEST_FLAGS'
    ).toEqual([]);
    expect(
      orphanedStageBounds,
      'Add requiredQuest alongside requiredQuestStage/maxQuestStage or remove the dead stage bound'
    ).toEqual([]);
  });
});
