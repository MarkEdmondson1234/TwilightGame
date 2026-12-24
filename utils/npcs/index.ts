/**
 * NPC Factory Functions - Re-exports
 *
 * This file re-exports all NPC factory functions for backward compatibility.
 * Individual NPC files are organized by location/type.
 */

// Village NPCs
export {
  createVillageElderNPC,
  createCatNPC,
  getCatDialogue,
  createOldWomanKnittingNPC,
  createDogNPC,
  createShopkeeperNPC,
  createVillageChildNPC,
  createDuckNPC,
  createSpringPeriwinkleNPC,
  createKittenNPC,
  createHomeKittenNPC,
} from './villageNPCs';

// Home/Family NPCs
export {
  createMumNPC,
} from './homeNPCs';

// Forest/Wildlife NPCs
export {
  createUmbraWolfNPC,
  createWitchWolfNPC,
  createChillBearNPC,
  createChillBearAtHomeNPC,
  createStellaNPC,
  createMorganNPC,
  createBunnyflyNPC,
  createMotherSeaNPC,
  createMushraNPC,
  createMushraShopNPC,
  createDaveadNPC,
  createDeerNPC,
  createPuffleNPC,
  createSuffleNPC,
  createProfessorBirdimenNPC,
  createPossumNPC,
  createSparrowNPC,
  createEugeneNPC,
  createEugeneNightNPC,
} from './forestNPCs';

// Farm NPCs
export {
  createCowNPC,
} from './farmNPCs';

// Travelling salesman
export { createMrBernardsNPC } from './mrBernards';

// Mine NPCs
export {
  createGoblinNPC,
  createKingLavaFrogNPC,
  createLavaFrogWorkerNPC,
  createNigelNPC,
  createNigelNightNPC,
} from './mineNPCs';

// Sea Side NPCs
export {
  createShellaNPC,
  createShellaAsleepNPC,
  SHELLA_NPC_ID,
} from './seaSideNPCs';
