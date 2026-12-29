import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import ScriptedControls from '../components/dialogue/ScriptedControls';
import { createMumNPC } from '../utils/npcs/homeNPCs';
import { cookingManager } from '../utils/CookingManager';
import { readCookingNextStep, readQuestNextStep } from '../utils/readQuestNextSteps';

const saved = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock('../GameState', () => ({ gameState: { loadCookingState: saved.load } }));
vi.mock('../utils/CharacterData', () => ({ characterData: { save: vi.fn() } }));
vi.mock('../utils/inventoryManager', () => ({
  inventoryManager: { getQuantity: () => 0, hasItem: () => false },
}));
vi.mock('../utils/StaminaManager', () => ({ staminaManager: {} }));
vi.mock('../utils/EventChainManager', () => ({ eventChainManager: {} }));
vi.mock('../utils/paintingLesson', () => ({ readPaintingNextStep: vi.fn() }));
vi.mock('../utils/DecorationManager', () => ({ decorationManager: {} }));
vi.mock('../data/questHandlers/gardeningQuestHandler', () => ({}));
vi.mock('../data/questHandlers/altheaChoresHandler', () => ({
  getCobwebsRemaining: () => 0,
  isTeaDelivered: () => true,
  areCookiesDelivered: () => false,
  isAltheaChoresDone: () => false,
}));

function load(mastered: string[] = [], learning: string[] = [], tea = true) {
  cookingManager.reset();
  saved.load.mockReturnValue({
    recipeBookUnlocked: true,
    fireplaceTutorialComplete: tea,
    unlockedRecipes: [...mastered, ...learning],
    recipeProgress: Object.fromEntries(
      [...mastered, ...learning].map((recipeId) => {
        const isMastered = mastered.includes(recipeId);
        return [recipeId, { recipeId, timesCooked: isMastered ? 3 : 2, isMastered }];
      })
    ),
  });
  cookingManager.initialise();
}

function choices(id = 'teach_cooking') {
  const dialogue = createMumNPC('mum_kitchen', { x: 7, y: 5 }).dialogue!.find((d) => d.id === id)!;
  const view = render(
    <ScriptedControls dialogue={dialogue} canUseAI={false} onClose={vi.fn()} onResponse={vi.fn()} />
  );
  const labels = view.getAllByRole('button').map((button) => button.textContent);
  view.unmount();
  return labels;
}

describe('Mum’s cooking tasters', () => {
  it('opens baking after tea even with an unfinished savoury lesson', () => {
    load([], [], false);
    expect(choices()).not.toContain('Tell me about baking.');
    expect(readCookingNextStep()?.action).toContain('tea');
    load();
    expect(choices()).toHaveLength(4);
    expect(readCookingNextStep()?.action).toContain('Ask Mum');
    expect(cookingManager.unlockRecipe('spaghetti_meat_sauce')).toBe(true);
    expect(choices()).toContain('Tell me about baking.');
    expect(choices('learn_baking')).toContain('Chocolate cookies, please!');
    expect(readCookingNextStep()?.details.join(' ')).toContain('baking');
    expect(readQuestNextStep('althea_chores')?.conversation?.topic).toContain('straight away');
    expect(cookingManager.unlockRecipe('cookies')).toBe(true);
    expect(choices()).toEqual([
      'I want to learn about desserts.',
      'Continue with savoury cooking.',
      'Continue with baking.',
      'Maybe later.',
    ]);
    expect(readQuestNextStep('althea_chores')?.action).toBe('Bake cookies for Althea');
  });

  it.each([
    ['spaghetti_meat_sauce', 'potato_pizza', 'roast_dinner', 'learn_savoury', 'Pizza with potatoes.'],
    ['crepes', 'marzipan_chocolates', 'vanilla_ice_cream', 'learn_desserts', 'What about marzipan chocolates?'],
    ['cookies', 'bread', 'chocolate_cake', 'learn_baking', 'How to make bread.'],
  ])('requires mastery at both steps after %s', (first, second, third, node, label) => {
    load([], [first]);
    expect(choices(node)).not.toContain(label);
    expect(cookingManager.unlockRecipe(second)).toBe(false);
    load([first]);
    expect(choices(node)).toContain(label);
    expect(cookingManager.unlockRecipe(second)).toBe(true);
    expect(cookingManager.unlockRecipe(third)).toBe(false);
    load([first, second]);
    expect(cookingManager.unlockRecipe(third)).toBe(true);
  });

  it('keeps legacy bread progress and offers cookies without losing the other lessons', () => {
    load(['spaghetti_meat_sauce'], ['bread']);
    expect(choices('learn_baking')).toContain('Chocolate cookies, please!');
    expect(readCookingNextStep()?.details.join(' ')).toContain('Bread: 2/3');
    expect(choices('learn_savoury')).toContain('Pizza with potatoes.');
  });

  it('graduates after nine recipes without requiring the post-course French toast', () => {
    const mastered = ['spaghetti_meat_sauce', 'potato_pizza', 'roast_dinner',
      'crepes', 'marzipan_chocolates', 'vanilla_ice_cream'];
    load(mastered);
    expect(choices()).toEqual(['Tell me about baking.', 'Maybe later.']);
    load([...mastered, 'cookies', 'bread', 'chocolate_cake']);
    expect(choices()).toEqual(['Maybe later.']);
    expect(readCookingNextStep()).toBeUndefined();
    expect(cookingManager.getUnlockedRecipes().map((r) => r.id)).toContain('french_toast');
  });
});
