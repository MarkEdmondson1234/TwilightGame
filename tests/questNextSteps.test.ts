import { describe, expect, it } from 'vitest';
import {
  picnicNextStep,
  sistersNextStep,
  kittenNextStep,
  lightsNextStep,
  beachNextStep,
  cookingNextStep,
  gardeningNextStep,
  altheaNextStep,
  type GardenGuideState,
  type ChoresGuideState,
} from '../utils/questNextSteps';
const garden: GardenGuideState = {
  offered: false,
  season: 'spring',
  task: 'spring',
  completed: [],
  cropCount: 0,
  honeyCount: 0,
};
const chores: ChoresGuideState = {
  done: false,
  cobwebsRemaining: 5,
  teaDelivered: false,
  cookiesDelivered: false,
  teaCount: 0,
  cookiesCount: 0,
  cookiesUnlocked: false,
};
describe('personal quest directions', () => {
  it('distinguishes the tea lesson, ingredients, mastery and returning to Mum', () => {
    expect(cookingNextStep({ teaComplete: false, recipes: [] }).action).toBe(
      'Make your first cup of tea'
    );
    const recipe = { name: 'Bread', timesCooked: 2, mastered: false, missing: ['2 Flour'] };
    const step = cookingNextStep({ teaComplete: true, recipes: [recipe] });
    expect(step.action).toContain('Gather');
    expect(step.details.join(' ')).toContain('2/3');
    expect(step.details.join(' ')).toContain('2 Flour');
    expect(
      cookingNextStep({ teaComplete: true, recipes: [{ ...recipe, missing: [] }] }).action
    ).toBe('Cook Bread');
    expect(
      cookingNextStep({ teaComplete: true, recipes: [{ ...recipe, mastered: true }] }).action
    ).toContain('Ask Mum');
  });
  it('shows held crops as ready to deliver, never as already completed', () => {
    const input = { ...garden, cropCount: 8 };
    const before = structuredClone(input);
    const step = gardeningNextStep(input);
    expect(step.action).toBe('Deliver 1 crop to Elias');
    expect(step.details.join(' ')).toContain('Seasons finished: 0/3');
    expect(step.details.join(' ')).toContain('1/1 crop');
    expect(input).toEqual(before);
  });
  it('requires honey rather than crops for autumn', () => {
    const input = { ...garden, season: 'autumn', task: 'autumn' as const, cropCount: 20 };
    expect(gardeningNextStep(input).action).toBe('Find honey for Elias');
    expect(gardeningNextStep({ ...input, honeyCount: 1 }).action).toBe('Deliver 1 Honey to Elias');
  });
  it('preserves an old task across seasons and allows a held item to be delivered in winter', () => {
    const step = gardeningNextStep({ ...garden, season: 'winter', cropCount: 1 });
    expect(step.action).toContain('Deliver');
    expect(step.details.join(' ')).toContain('spring task is still active');
    expect(gardeningNextStep({ ...garden, season: 'winter', task: null }).action).toContain(
      'another activity'
    );
  });
  it('distinguishes an offer, a new task and waiting after a finished season', () => {
    expect(gardeningNextStep({ ...garden, offered: true }).action).toContain('Accept');
    expect(gardeningNextStep({ ...garden, task: null }).action).toContain('Ask Elias');
    expect(gardeningNextStep({ ...garden, task: null, completed: ['spring'] }).action).toContain(
      'another activity'
    );
  });
  it('prioritises a ready chore delivery while keeping the other chores visible', () => {
    const step = altheaNextStep({ ...chores, teaCount: 1 });
    expect(step.action).toBe('Give Althea your tea');
    expect(step.details.join(' ')).toContain('not yet delivered');
    expect(step.details.join(' ')).toContain('Cobwebs cleaned: 0/5');
  });
  it('never asks for an already-delivered cup, even when the bag is empty', () => {
    const step = altheaNextStep({ ...chores, teaDelivered: true, cobwebsRemaining: 0 });
    expect(step.action).toBe('Ask Mum about learning cookies');
    expect(step.details).toContain('Tea: delivered.');
    expect(
      altheaNextStep({ ...chores, teaDelivered: true, cobwebsRemaining: 0, cookiesUnlocked: true })
        .action
    ).toBe('Bake cookies for Althea');
  });
  it('offers dusting independently and waits for the final conversation after all chores', () => {
    expect(altheaNextStep(chores).action).toBe('Dust Althea’s cobwebs');
    expect(
      altheaNextStep({
        ...chores,
        done: true,
        teaDelivered: true,
        cookiesDelivered: true,
        cobwebsRemaining: 0,
      }).action
    ).toBe('Return to Althea to hear her story');
  });
});

describe('story objectives', () => {
  const picnic = { blanket: false, basket: false, piles: 2, meals: 1, capacity: 3 };
  it('follows the picnic conversations and counts real piles and packed meals', () => {
    for (const stage of ['active', 'ask_mum_blanket', 'ask_mum_food']) {
      expect(picnicNextStep(stage, picnic)?.where).toContain('Mum');
    }
    expect(picnicNextStep('shed_cleaning', picnic)?.action).toContain('2');
    expect(picnicNextStep('cooking_problem', picnic)?.conversation?.npcId).toBe('shopkeeper');
    expect(picnicNextStep('filling_basket', picnic)?.where).toContain('kitchen');
    expect(picnicNextStep('filling_basket', picnic)?.action).toContain('Add Food');
    expect(picnicNextStep('filling_basket', { ...picnic, basket: true })?.action).toContain('1/3');
    expect(picnicNextStep('completed', picnic)).toBeUndefined();
  });

  it('requires both the right stage and the actual picnic items for a delivery', () => {
    const packed = { ...picnic, meals: 3 };
    expect(picnicNextStep('blanket_obtained', picnic)?.conversation).toBeUndefined();
    expect(
      picnicNextStep('blanket_obtained', { ...picnic, blanket: true })?.conversation?.kind
    ).toBe('delivery');
    expect(picnicNextStep('give_basket', packed)?.conversation).toBeUndefined();
    expect(
      picnicNextStep('give_basket', { ...picnic, basket: true })?.conversation
    ).toBeUndefined();
    expect(picnicNextStep('give_basket', { ...packed, basket: true })?.conversation?.kind).toBe(
      'delivery'
    );
  });

  it('takes the letter and photograph to Juniper separately, then returns to Althea', () => {
    expect(sistersNextStep('letter_given', false, true)?.conversation).toBeUndefined();
    expect(sistersNextStep('letter_given', true, false)?.conversation?.npcId).toBe('witch');
    expect(sistersNextStep('photo_needed', true, false)?.action).toMatch(/photograph/i);
    expect(sistersNextStep('photo_needed', true, false)?.conversation).toBeUndefined();
    expect(sistersNextStep('photo_needed', false, true)?.conversation?.kind).toBe('delivery');
    expect(sistersNextStep('photo_delivered', false, false)?.conversation?.npcId).toBe(
      'old_woman_knitting'
    );
    expect(sistersNextStep('complete', true, true)).toBeUndefined();
  });

  it('points to the pending kitten choice on both branches', () => {
    for (const stage of ['found', 'search_owner', 'adopt', 'let_go']) {
      expect(kittenNextStep(stage)?.where).toContain('Make your choice');
      expect(kittenNextStep(stage)?.conversation).toBeUndefined();
    }
    for (const stage of ['home', 'farewell']) expect(kittenNextStep(stage)).toBeUndefined();
  });

  it('explains the optional witch route and counts down only on the cautious path', () => {
    expect(lightsNextStep('rumours', false, 0)?.details.join(' ')).toContain('Garden');
    expect(lightsNextStep('rumours', true, 0)?.details.join(' ')).not.toContain('Garden');
    expect(lightsNextStep('cautious_path', false, 2)?.action).toContain('2 days');
    expect(lightsNextStep('cautious_path', false, 1)?.action).toContain('1 day');
    for (const stage of ['brave_path', 'witch_path', 'cautious_path']) {
      expect(lightsNextStep(stage, true, 0)?.action).toBeTruthy();
      expect(lightsNextStep(stage, true, 0)?.conversation).toBeUndefined();
    }
    expect(lightsNextStep('resolution', true, 0)).toBeUndefined();
    expect(beachNextStep('complete', true, true)).toBeUndefined();
  });
});
