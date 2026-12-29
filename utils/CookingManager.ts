/**
 * CookingManager - Single Source of Truth for the cooking system
 *
 * Following SSoT principle from CLAUDE.md
 *
 * Manages:
 * - Unlocked and mastered recipes
 * - Recipe availability (based on prerequisites)
 * - Cooking process (ingredient consumption, food production)
 * - Recipe teaching and learning
 *
 * Recipe Progress:
 * - Unknown: Player hasn't discovered the recipe yet
 * - Unlocked: Player knows the recipe and can attempt it
 * - Mastered: Player has cooked it successfully 3+ times
 */

import {
  type RecipeDefinition,
  type RecipeCategory,
  RECIPES,
  getRecipe,
  canUnlockRecipe,
  NPC_FOOD_PREFERENCES,
  type CookingDomain,
  isCookingDomain,
  COOKING_DOMAINS,
  getRecipesByDomain,
} from '../data/recipes';
import { getItem } from '../data/items';
import { inventoryManager } from './inventoryManager';
import { gameState } from '../GameState';
import { characterData } from './CharacterData';
import { staminaManager } from './StaminaManager';
import { eventBus, GameEvent } from './EventBus';
import { TimeManager } from './TimeManager';
import { debugLog } from './debugLog';
import { reportMessageOnce } from './errorReporting';

// Constants
const MASTERY_THRESHOLD = 3; // Cook a recipe this many times to master it

export interface RecipeProgress {
  recipeId: string;
  timesCooked: number;
  isMastered: boolean;
  unlockedAt: number; // Game day when unlocked
}

export interface CookingState {
  recipeBookUnlocked: boolean; // Whether player has talked to Mum to learn cooking
  fireplaceTutorialComplete: boolean; // Whether the tea lesson is complete (legacy unlocks are preserved)
  unlockedRecipes: string[]; // Recipe IDs the player knows
  recipeProgress: Record<string, RecipeProgress>;
  cookingCourseCongratsShown?: boolean; // Whether the course-complete toast has already fired
  cookbookShopUnlocked?: boolean; // Whether the Cookbook is purchasable in the village shop
}

export interface CookingResult {
  success: boolean;
  message: string;
  foodProduced?: { itemId: string; quantity: number };
  masteryAchieved?: boolean;
}

class CookingManagerClass {
  private unlockedRecipes: Set<string> = new Set();
  private recipeProgress: Map<string, RecipeProgress> = new Map();
  private recipeBookUnlocked = false; // Track locally to avoid circular dependency with GameState
  private fireplaceTutorialComplete = false;
  private cookingCourseCongratsShown = false;
  private cookbookShopUnlocked = false;
  private initialised = false;

  /**
   * Initialise the cooking manager with saved data
   */
  initialise(): void {
    if (this.initialised) return;

    const saved = gameState.loadCookingState();
    if (saved) {
      // Load recipeBookUnlocked locally (critical: don't rely on reading from GameState later)
      this.recipeBookUnlocked = saved.recipeBookUnlocked ?? false;
      this.fireplaceTutorialComplete = saved.fireplaceTutorialComplete ?? false;
      this.cookingCourseCongratsShown = saved.cookingCourseCongratsShown ?? false;
      this.cookbookShopUnlocked = saved.cookbookShopUnlocked ?? false;

      // Load unlocked recipes
      saved.unlockedRecipes.forEach((id) => this.unlockedRecipes.add(id));

      // Load progress
      Object.entries(saved.recipeProgress).forEach(([id, progress]) => {
        this.recipeProgress.set(id, progress);
      });

      debugLog(
        'CookingManager',
        `Loaded state: recipeBookUnlocked=${this.recipeBookUnlocked}, ` +
          `recipes=${saved.unlockedRecipes.length}, progress=${Object.keys(saved.recipeProgress).length}`
      );
    }

    // Starter recipes are always available (MUST be added regardless of saved state)
    Object.values(RECIPES).forEach((recipe) => {
      if (recipe.category === 'starter') {
        this.unlockedRecipes.add(recipe.id);
      }
    });

    // CRITICAL: Ensure tea is always unlocked (defensive programming)
    // NOTE: currently unreachable — tea is category 'starter' and the loop
    // directly above already re-added it. Left as a guard for a future
    // reclassification, and deliberately NOT wired to Sentry for that reason.
    if (!this.unlockedRecipes.has('tea')) {
      console.warn('[CookingManager] ⚠️ Tea was missing from unlocked recipes! Re-adding it.');
      this.unlockedRecipes.add('tea');
    }

    // DATA MIGRATION: If a recipe has progress but isn't unlocked, unlock it automatically
    // This handles edge cases where save data gets partially corrupted
    this.recipeProgress.forEach((progress, recipeId) => {
      if (!this.unlockedRecipes.has(recipeId)) {
        console.warn(
          `[CookingManager] ⚠️ Recipe '${recipeId}' has progress but wasn't unlocked! Auto-unlocking it.`
        );
        this.unlockedRecipes.add(recipeId);
        reportMessageOnce(
          'Cooking self-heal: recipe has progress but was not unlocked',
          'persistence',
          { recipeId, reason: 'progress_without_unlock' },
          `cooking:self_heal:${recipeId}`
        );
      }
    });

    // Repair old successful cooks without taking away legacy lesson unlocks.
    if ((this.recipeProgress.get('tea')?.timesCooked ?? 0) > 0) {
      this.fireplaceTutorialComplete = true;
    }

    this.initialised = true;
    debugLog('CookingManager', `Initialised with ${this.unlockedRecipes.size} unlocked recipes`);
    debugLog('CookingManager', `Unlocked recipes:`, Array.from(this.unlockedRecipes));

    // Save initial state to ensure starter recipes are persisted
    this.save();
  }

  /**
   * Check if a recipe is unlocked (player knows it)
   */
  isRecipeUnlocked(recipeId: string): boolean {
    // Starter recipes are ALWAYS unlocked, regardless of saved state
    const recipe = getRecipe(recipeId);
    if (recipe && recipe.category === 'starter') {
      return true;
    }

    return this.unlockedRecipes.has(recipeId);
  }

  /**
   * Check if a recipe is mastered
   */
  isRecipeMastered(recipeId: string): boolean {
    const progress = this.recipeProgress.get(recipeId);
    return progress?.isMastered ?? false;
  }

  /**
   * Get all unlocked recipes
   */
  getUnlockedRecipes(): RecipeDefinition[] {
    // Create a set to ensure uniqueness, excluding starter recipes (tea is fireplace-only)
    const recipeIds = new Set(
      Array.from(this.unlockedRecipes).filter((id) => {
        const recipe = getRecipe(id);
        return recipe && recipe.category !== 'starter';
      })
    );

    // When Mum's cooking course is complete, also include courseRequired recipes
    if (this.isCookingCourseComplete()) {
      Object.values(RECIPES).forEach((recipe) => {
        if (recipe.courseRequired) {
          recipeIds.add(recipe.id);
        }
      });
    }

    return Array.from(recipeIds)
      .map((id) => getRecipe(id))
      .filter((r): r is RecipeDefinition => r !== undefined);
  }

  /**
   * Get all mastered recipes
   */
  getMasteredRecipes(): RecipeDefinition[] {
    return Array.from(this.recipeProgress.values())
      .filter((p) => p.isMastered)
      .map((p) => getRecipe(p.recipeId))
      .filter((r): r is RecipeDefinition => r !== undefined);
  }

  /**
   * Get recipes that can be unlocked (prerequisites met but not yet unlocked)
   */
  getUnlockableRecipes(): RecipeDefinition[] {
    const masteredIds = this.getMasteredRecipeIds();
    return Object.values(RECIPES).filter((recipe) => {
      if (this.unlockedRecipes.has(recipe.id)) return false;
      return canUnlockRecipe(recipe.id, masteredIds);
    });
  }

  /** Mum offers every ready lesson, even while another domain is in progress. */
  getAvailableLessons(): RecipeDefinition[] {
    if (!this.isFireplaceTutorialComplete()) return [];
    return this.getUnlockableRecipes().filter((recipe) => isCookingDomain(recipe.category));
  }

  /**
   * Get IDs of all mastered recipes
   */
  getMasteredRecipeIds(): string[] {
    return Array.from(this.recipeProgress.values())
      .filter((p) => p.isMastered)
      .map((p) => p.recipeId);
  }

  /**
   * Get all mastered domains
   */
  getMasteredDomains(): CookingDomain[] {
    const masteredDomains: Set<CookingDomain> = new Set();

    COOKING_DOMAINS.forEach((domain) => {
      if (this.isDomainMastered(domain)) {
        masteredDomains.add(domain);
      }
    });

    return Array.from(masteredDomains);
  }

  /**
   * Get count of mastered domains
   */
  getMasteredDomainCount(): number {
    return this.getMasteredDomains().length;
  }

  /**
   * Check if a domain is mastered (all recipes in domain are mastered)
   */
  isDomainMastered(domain: CookingDomain): boolean {
    const domainRecipes = getRecipesByDomain(domain);
    if (domainRecipes.length === 0) return false;

    return domainRecipes.every((recipe) => this.isRecipeMastered(recipe.id));
  }

  /**
   * Check if all recipes in a domain have been unlocked (regardless of mastery)
   */
  isDomainAllRecipesUnlocked(domain: CookingDomain): boolean {
    const domainRecipes = getRecipesByDomain(domain);
    if (domainRecipes.length === 0) return false;
    return domainRecipes.every((recipe) => this.isRecipeUnlocked(recipe.id));
  }

  /**
   * Unlock a recipe (player learns it)
   * Returns true if unlocked, false if already unlocked or prerequisites not met
   */
  unlockRecipe(recipeId: string): boolean {
    const recipe = getRecipe(recipeId);
    if (!recipe) {
      console.warn(`[CookingManager] ❌ Unknown recipe: ${recipeId}`);
      return false;
    }

    if (this.unlockedRecipes.has(recipeId)) {
      debugLog('CookingManager', `ℹ️ Recipe already unlocked: ${recipe.displayName}`);
      return false;
    }

    // Check prerequisites
    const masteredIds = this.getMasteredRecipeIds();
    if (!canUnlockRecipe(recipeId, masteredIds)) {
      if (recipe.unlockRequirement) {
        const prereqRecipe = getRecipe(recipe.unlockRequirement);
        const prereqName = prereqRecipe?.displayName || recipe.unlockRequirement;
        console.warn(
          `[CookingManager] ⚠️ Cannot unlock "${recipe.displayName}" - must master "${prereqName}" first`
        );
      } else {
        console.warn(`[CookingManager] ⚠️ Prerequisites not met for: ${recipe.displayName}`);
      }
      return false;
    }

    this.unlockedRecipes.add(recipeId);
    debugLog('CookingManager', `📖 Unlocked recipe: ${recipe.displayName}`);
    this.save();
    return true;
  }

  /**
   * Teach a recipe from an NPC
   */
  teachRecipe(recipeId: string, npcId: string): boolean {
    const recipe = getRecipe(recipeId);
    if (!recipe) return false;

    // Check if this NPC teaches this recipe
    if (recipe.teacherNpc && recipe.teacherNpc !== npcId) {
      console.warn(`[CookingManager] ${npcId} doesn't teach ${recipe.displayName}`);
      return false;
    }

    if (this.unlockRecipe(recipeId)) {
      debugLog('CookingManager', `👩‍🍳 ${npcId} taught you: ${recipe.displayName}`);
      return true;
    }

    return false;
  }

  /**
   * Check if player has all ingredients for a recipe
   */
  hasIngredients(recipeId: string): boolean {
    const recipe = getRecipe(recipeId);
    if (!recipe) return false;

    return recipe.ingredients.every((ing) => inventoryManager.hasItem(ing.itemId, ing.quantity));
  }

  /**
   * Get missing ingredients for a recipe
   */
  getMissingIngredients(recipeId: string): Array<{ itemId: string; have: number; need: number }> {
    const recipe = getRecipe(recipeId);
    if (!recipe) return [];

    const missing: Array<{ itemId: string; have: number; need: number }> = [];

    recipe.ingredients.forEach((ing) => {
      const have = inventoryManager.getQuantity(ing.itemId);
      if (have < ing.quantity) {
        missing.push({
          itemId: ing.itemId,
          have,
          need: ing.quantity,
        });
      }
    });

    return missing;
  }

  /**
   * Format missing ingredients into a user-friendly message
   */
  private formatMissingIngredientsMessage(
    missing: Array<{ itemId: string; have: number; need: number }>,
    recipeName: string
  ): string {
    if (missing.length === 0) {
      return `You have all ingredients for ${recipeName}!`;
    }

    // Get ingredient names
    const missingNames = missing.map(({ itemId }) => {
      const item = getItem(itemId);
      return item?.displayName || itemId;
    });

    // Format as simple list
    const ingredientList = missingNames.join(', ');

    return `You can't cook this, because you are missing these ingredients: ${ingredientList}`;
  }

  /**
   * Cook a recipe - consumes ingredients and produces food
   * Returns result with success and any produced items
   * @param recipeId - Recipe to cook
   * @param _campfireBonus - Optional parameter (unused, kept for backwards compatibility)
   * @param mapId - Current room; tea requires Mum's kitchen. Other recipes retain existing rules.
   */
  cook(recipeId: string, _campfireBonus = 0, mapId?: string): CookingResult {
    if (recipeId === 'tea' && mapId !== 'mums_kitchen') {
      return {
        success: false,
        message:
          "Tea needs Mum's kettle — take your recipe book to the fireplace in Mum's kitchen.",
      };
    }
    const recipe = getRecipe(recipeId);
    if (!recipe) {
      return { success: false, message: 'Unknown recipe.' };
    }

    // Check if recipe is unlocked
    if (!this.isRecipeUnlocked(recipeId)) {
      return {
        success: false,
        message: `You haven't learned how to make ${recipe.displayName} yet.`,
      };
    }

    const practiceCup =
      recipeId === 'tea' &&
      this.isRecipeBookUnlocked() &&
      (this.recipeProgress.get('tea')?.timesCooked ?? 0) === 0;

    // Mum supplies missing ingredients for one successful practice cup.
    if (!practiceCup && !this.hasIngredients(recipeId)) {
      // Before the lesson a missing-milk message sends the player off to buy milk that
      // Mum would have supplied the moment they asked her — point them at Mum instead.
      if (
        recipeId === 'tea' &&
        !this.isRecipeBookUnlocked() &&
        (this.recipeProgress.get('tea')?.timesCooked ?? 0) === 0
      ) {
        return {
          success: false,
          message:
            "Ask Mum to teach you to cook first — she'll help with the ingredients for your first cup of tea.",
        };
      }
      const missing = this.getMissingIngredients(recipeId);
      return {
        success: false,
        message: this.formatMissingIngredientsMessage(missing, recipe.displayName),
      };
    }

    // Invalid attempts must not spend stamina.
    if (!staminaManager.performActivity('cook')) {
      return { success: false, message: "You're too tired to cook right now." };
    }

    // Consume ingredients (skip persistent items like sourdough starter)
    recipe.ingredients.forEach((ing) => {
      if (!getItem(ing.itemId)?.persistent) {
        inventoryManager.removeItem(
          ing.itemId,
          Math.min(ing.quantity, inventoryManager.getQuantity(ing.itemId))
        );
      }
    });

    // Get current progress to determine mastery level
    const currentProgress = this.recipeProgress.get(recipeId);
    const timesCooked = currentProgress?.timesCooked || 0;

    // Produce food with mastery level
    const resultItemId = recipe.resultItemId;
    const resultQuantity = recipe.resultQuantity;
    // Mastery level = times cooked (will be 0 for first attempt, 1 for second, etc.)
    inventoryManager.addItem(resultItemId, resultQuantity, timesCooked);

    // Update progress
    let progress = this.recipeProgress.get(recipeId);
    let masteryAchieved = false;

    if (!progress) {
      progress = {
        recipeId,
        timesCooked: 1,
        isMastered: false,
        unlockedAt: TimeManager.getCurrentTime().totalDays,
      };
      this.recipeProgress.set(recipeId, progress);
    } else {
      progress.timesCooked++;
    }

    // Check for mastery
    if (!progress.isMastered && progress.timesCooked >= MASTERY_THRESHOLD) {
      progress.isMastered = true;
      masteryAchieved = true;
      debugLog('CookingManager', `🌟 Mastered recipe: ${recipe.displayName}!`);
    }

    // Check for full course completion (all 3 domains mastered) — fires once.
    // Deliberately NOT gated on `masteryAchieved` from this specific cook: a player who
    // completed the course in an earlier session (before this flag existed) would
    // otherwise never trigger it again, since none of their recipes will newly cross
    // the mastery threshold. Checking unconditionally on every successful cook means it
    // fires on the very next cook after the course is (or was already) complete.
    if (!this.cookingCourseCongratsShown && this.isCookingCourseComplete()) {
      this.cookingCourseCongratsShown = true;
      debugLog('CookingManager', '🎉 Cooking course complete! All domains mastered.');
      eventBus.emit(GameEvent.COOKING_COURSE_COMPLETE, {});
    }

    // Log result
    debugLog(
      'CookingManager',
      `🍳 Cooked ${recipe.displayName} (${progress?.timesCooked || 0}x total)`
    );

    if (recipeId === 'tea') this.fireplaceTutorialComplete = true;

    // Save inventory and cooking state
    this.saveInventory();
    this.save();
    // Only a recipe's first cook is news: "learned to cook", not every batch.
    eventBus.emit(GameEvent.PLAYER_MILESTONE, {
      milestoneId: 'cooking',
      detail: progress.timesCooked === 1 ? recipeId : undefined,
    });

    // Build result message
    let message = masteryAchieved
      ? `Cooked ${resultQuantity}x ${recipe.displayName}! You've mastered this recipe!`
      : `Cooked ${resultQuantity}x ${recipe.displayName}!`;

    if (recipeId === 'tea') {
      message +=
        ' Your tea is in your bag. Talk to Mum and ask her to teach you to cook to choose your next lesson.';
      if (practiceCup) message += ' Mum helped with your practice cup!';
    }

    return {
      success: true,
      message,
      foodProduced: {
        itemId: resultItemId,
        quantity: resultQuantity,
      },
      masteryAchieved,
    };
  }

  /**
   * Get recipe progress
   */
  getProgress(recipeId: string): RecipeProgress | undefined {
    return this.recipeProgress.get(recipeId);
  }

  /**
   * Get recipes by category
   */
  getRecipesByCategory(category: RecipeCategory): RecipeDefinition[] {
    return Object.values(RECIPES).filter((r) => r.category === category);
  }

  /**
   * Get unlocked recipes by category
   */
  getUnlockedRecipesByCategory(category: RecipeCategory): RecipeDefinition[] {
    return this.getUnlockedRecipes().filter((r) => r.category === category);
  }

  /**
   * Check if an NPC would love this food
   */
  wouldNpcLoveFood(npcId: string, recipeId: string): boolean {
    const recipe = getRecipe(recipeId);
    if (!recipe) return false;

    const preferences = NPC_FOOD_PREFERENCES[npcId];
    if (!preferences) return false;

    return preferences.includes(recipe.category);
  }

  /**
   * Get cooking state for saving
   */
  getCookingState(): CookingState {
    const recipeProgressObj: Record<string, RecipeProgress> = {};
    this.recipeProgress.forEach((progress, id) => {
      recipeProgressObj[id] = progress;
    });

    return {
      recipeBookUnlocked: this.recipeBookUnlocked, // Use local value, not GameState
      fireplaceTutorialComplete: this.fireplaceTutorialComplete,
      unlockedRecipes: Array.from(this.unlockedRecipes),
      recipeProgress: recipeProgressObj,
      cookingCourseCongratsShown: this.cookingCourseCongratsShown,
      cookbookShopUnlocked: this.cookbookShopUnlocked,
    };
  }

  /**
   * Check if recipe book is unlocked
   */
  isRecipeBookUnlocked(): boolean {
    return this.recipeBookUnlocked;
  }

  /**
   * Check if the fireplace tutorial has been completed (successful tea, or a preserved legacy unlock)
   */
  isFireplaceTutorialComplete(): boolean {
    return this.fireplaceTutorialComplete;
  }

  /**
   * True between Mum giving the tea lesson and the first successful cup — the window
   * in which the kitchen fireplace is highlighted so a new player can find it.
   */
  isTeaLessonPending(): boolean {
    return this.recipeBookUnlocked && !this.fireplaceTutorialComplete;
  }

  /**
   * Check if Mum's full cooking course is complete (all 3 domains mastered)
   * When true, post-course recipes (courseRequired: true) become available
   */
  isCookingCourseComplete(): boolean {
    return COOKING_DOMAINS.every((domain) => this.isDomainMastered(domain));
  }

  /**
   * Unlock the recipe book (called when player talks to Mum)
   * This is the ONLY way to unlock the recipe book - ensures single source of truth
   */
  unlockRecipeBook(): void {
    if (this.recipeBookUnlocked) {
      debugLog('CookingManager', 'Recipe book already unlocked');
      return;
    }

    this.recipeBookUnlocked = true;
    debugLog('CookingManager', '📖 Recipe book unlocked!');

    // Sync to GameState (for backwards compatibility and other systems that check it)
    gameState.unlockRecipeBook();

    // Save immediately
    this.save();
    // Receiving the book is otherwise silent: nothing on screen says it exists.
    eventBus.emit(GameEvent.RECIPE_BOOK_UNLOCKED, {});
  }

  /**
   * Check if the Cookbook is purchasable in the village shop
   */
  isCookbookShopUnlocked(): boolean {
    return this.cookbookShopUnlocked;
  }

  /**
   * Unlock the Cookbook for purchase in the village shop (called when Mum tells the
   * player how to learn more recipes)
   */
  unlockCookbookShop(): void {
    if (this.cookbookShopUnlocked) return;

    this.cookbookShopUnlocked = true;
    debugLog('CookingManager', '📚 Cookbook now available in the village shop!');
    this.save();
  }

  /**
   * Save cooking state to GameState
   * Uses the unified CharacterData API for consistent persistence
   */
  private save(): void {
    const state = this.getCookingState();
    characterData.save('cooking', state);
  }

  /**
   * Save inventory to GameState
   */
  private saveInventory(): void {
    const inventoryData = inventoryManager.getInventoryData();
    characterData.saveInventory(inventoryData.items, inventoryData.tools);
  }

  /**
   * Reset all cooking progress (for new game)
   */
  reset(): void {
    this.unlockedRecipes.clear();
    this.recipeProgress.clear();
    this.recipeBookUnlocked = false;
    this.fireplaceTutorialComplete = false;
    this.cookingCourseCongratsShown = false;
    this.cookbookShopUnlocked = false;
    this.initialised = false;

    // Re-add starter recipes
    Object.values(RECIPES).forEach((recipe) => {
      if (recipe.category === 'starter') {
        this.unlockedRecipes.add(recipe.id);
      }
    });

    // CRITICAL: Ensure tea is always unlocked (defensive programming)
    if (!this.unlockedRecipes.has('tea')) {
      console.warn('[CookingManager] ⚠️ Tea was missing after reset! Re-adding it.');
      this.unlockedRecipes.add('tea');
    }

    debugLog('CookingManager', 'Reset cooking progress');
    debugLog('CookingManager', `Unlocked recipes after reset:`, Array.from(this.unlockedRecipes));

    // Save reset state to persist starter recipes
    this.save();
  }

  /**
   * Debug: Get summary of cooking state
   */
  getSummary(): string {
    const lines: string[] = ['=== COOKING ==='];
    const unlocked = this.getUnlockedRecipes();
    const mastered = this.getMasteredRecipes();

    lines.push(`Unlocked: ${unlocked.length} recipes`);
    lines.push(`Mastered: ${mastered.length} recipes`);

    if (unlocked.length > 0) {
      lines.push('');
      lines.push('Known recipes:');
      unlocked.forEach((recipe) => {
        const progress = this.getProgress(recipe.id);
        const masteryStr = progress?.isMastered ? ' ⭐' : '';
        const timesStr = progress ? ` (${progress.timesCooked}x)` : '';
        lines.push(`  ${recipe.displayName}${timesStr}${masteryStr}`);
      });
    }

    return lines.join('\n');
  }
}

// Singleton instance
export const cookingManager = new CookingManagerClass();
