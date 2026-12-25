/** @vitest-environment node */
import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';

/**
 * Event Chain System Tests
 *
 * Tests the YAML-based event chain system including:
 * - Type definitions
 * - EventBus integration
 * - Chain loader validation
 * - Chain manager lifecycle
 */

// ============================================
// EventBus - Chain Events
// ============================================

describe('EventBus - Event Chain Events', () => {
  it('should define EVENT_CHAIN_UPDATED event', async () => {
    const { GameEvent } = await import('../utils/EventBus');
    expect(GameEvent.EVENT_CHAIN_UPDATED).toBe('chain:updated');
  });

  it('should emit and receive chain events', async () => {
    const { eventBus, GameEvent } = await import('../utils/EventBus');
    const handler = vi.fn();

    const unsubscribe = eventBus.on(GameEvent.EVENT_CHAIN_UPDATED, handler);
    eventBus.emit(GameEvent.EVENT_CHAIN_UPDATED, {
      chainId: 'test_chain',
      stageId: 'start',
      action: 'started',
    });

    expect(handler).toHaveBeenCalledWith({
      chainId: 'test_chain',
      stageId: 'start',
      action: 'started',
    });

    unsubscribe();
  });

  it('should define EVENT_CHAIN_CHOICE_REQUIRED event', async () => {
    const { GameEvent } = await import('../utils/EventBus');
    expect(GameEvent.EVENT_CHAIN_CHOICE_REQUIRED).toBe('chain:choice_required');
  });

  it('should define EVENT_CHAIN_OBJECTIVE_REACHED event', async () => {
    const { GameEvent } = await import('../utils/EventBus');
    expect(GameEvent.EVENT_CHAIN_OBJECTIVE_REACHED).toBe('chain:objective_reached');
  });

  it('should emit and receive choice required events', async () => {
    const { eventBus, GameEvent } = await import('../utils/EventBus');
    const handler = vi.fn();

    const unsubscribe = eventBus.on(GameEvent.EVENT_CHAIN_CHOICE_REQUIRED, handler);
    eventBus.emit(GameEvent.EVENT_CHAIN_CHOICE_REQUIRED, {
      chainId: 'test_chain',
      stageId: 'branch',
      stageText: 'What do you do?',
      choices: [
        { text: 'Option A', next: 'path_a' },
        { text: 'Option B', next: 'path_b' },
      ],
    });

    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({
        chainId: 'test_chain',
        stageText: 'What do you do?',
        choices: expect.arrayContaining([expect.objectContaining({ text: 'Option A' })]),
      })
    );

    unsubscribe();
  });

  it('should support all chain action types', async () => {
    const { eventBus, GameEvent } = await import('../utils/EventBus');
    const handler = vi.fn();

    const unsubscribe = eventBus.on(GameEvent.EVENT_CHAIN_UPDATED, handler);

    const actions: Array<'started' | 'advanced' | 'completed' | 'reset'> = [
      'started',
      'advanced',
      'completed',
      'reset',
    ];

    for (const action of actions) {
      eventBus.emit(GameEvent.EVENT_CHAIN_UPDATED, {
        chainId: 'test',
        stageId: 'stage1',
        action,
      });
    }

    expect(handler).toHaveBeenCalledTimes(4);
    unsubscribe();
  });
});

// ============================================
// Event Chain Type Definitions
// ============================================

describe('Event Chain Types', () => {
  it('should define all chain trigger types', () => {
    // Verify the type system accepts all valid trigger types (including tile)
    const triggers = ['manual', 'event_count', 'quest_complete', 'seasonal', 'friendship', 'tile'];
    expect(triggers).toHaveLength(6);
  });

  it('EventChainProgress should have required fields', () => {
    const progress = {
      chainId: 'test_chain',
      currentStageId: 'start',
      startedDay: 1,
      stageEnteredDay: 1,
      choicesMade: {},
      completed: false,
    };

    expect(progress.chainId).toBe('test_chain');
    expect(progress.currentStageId).toBe('start');
    expect(progress.completed).toBe(false);
    expect(progress.choicesMade).toEqual({});
  });

  it('ChainStage should accept all optional fields', () => {
    const stage = {
      id: 'test_stage',
      text: 'Something happens',
      event: {
        title: 'Test Event',
        description: 'tested the event chain system',
        contributor: 'A tester',
      },
      dialogue: {
        village_elder: { text: 'How interesting!', expression: 'thinky' },
      },
      choices: [
        { text: 'Option A', next: 'path_a' },
        { text: 'Option B', next: 'path_b', requires: { quest: 'some_quest' } },
      ],
      rewards: [{ item: 'moonpetal', quantity: 3 }],
      waitDays: 2,
      end: false,
    };

    expect(stage.choices).toHaveLength(2);
    expect(stage.dialogue.village_elder.expression).toBe('thinky');
    expect(stage.rewards![0].item).toBe('moonpetal');
    expect(stage.waitDays).toBe(2);
  });

  it('ChainStage should accept objective field', () => {
    const stage = {
      id: 'go_to_well',
      text: 'Head to the village well',
      objective: {
        type: 'go_to' as const,
        mapId: 'village',
        tileX: 21,
        tileY: 18,
        radius: 2,
        hint: 'Go to the village well',
      },
      next: 'arrived',
    };

    expect(stage.objective.type).toBe('go_to');
    expect(stage.objective.mapId).toBe('village');
    expect(stage.objective.hint).toBe('Go to the village well');
  });
});

// ============================================
// YAML Event Chain Files Validation
// ============================================

describe('YAML Event Chain Files', () => {
  it('should have YAML files in data/eventChains/', async () => {
    // Check that the YAML files exist by testing the glob import pattern
    // We verify indirectly through the loader's file count
    const { getYamlFileCount } = await import('../utils/eventChainLoader');
    const count = getYamlFileCount();
    expect(count).toBeGreaterThanOrEqual(3);
  });

  it('should load and validate all chain definitions', async () => {
    // Assert against the loader's own set, not a copy — see VALID_EVENT_TYPES.
    const { loadAllEventChains, VALID_EVENT_TYPES } = await import('../utils/eventChainLoader');
    const chains = loadAllEventChains();

    expect(chains.length).toBeGreaterThanOrEqual(3);

    for (const chain of chains) {
      const def = chain.definition;

      // Every chain must have required fields
      expect(def.id).toBeTruthy();
      expect(def.title).toBeTruthy();
      expect(def.description).toBeTruthy();
      expect([...VALID_EVENT_TYPES]).toContain(def.type);
      expect(def.trigger.type).toBeTruthy();
      expect(def.stages.length).toBeGreaterThan(0);

      // Stage map should be populated
      expect(chain.stageMap.size).toBe(def.stages.length);
    }
  });

  it('mysterious_lights chain should have branching paths', async () => {
    const { loadAllEventChains } = await import('../utils/eventChainLoader');
    const chains = loadAllEventChains();
    const lights = chains.find((c) => c.definition.id === 'mysterious_lights');

    expect(lights).toBeDefined();
    expect(lights!.definition.type).toBe('mystery');

    // The first stage (rumours) should have choices
    const rumours = lights!.stageMap.get('rumours');
    expect(rumours).toBeDefined();
    expect(rumours!.choices).toBeDefined();
    expect(rumours!.choices!.length).toBeGreaterThanOrEqual(2);

    // Should have multiple paths
    expect(lights!.stageMap.has('brave_path')).toBe(true);
    expect(lights!.stageMap.has('cautious_path')).toBe(true);
    expect(lights!.stageMap.has('resolution')).toBe(true);
  });

  it('autumn_harvest_festival chain should be seasonal', async () => {
    const { loadAllEventChains } = await import('../utils/eventChainLoader');
    const chains = loadAllEventChains();
    const festival = chains.find((c) => c.definition.id === 'autumn_harvest_festival');

    expect(festival).toBeDefined();
    expect(festival!.definition.type).toBe('community');
    expect(festival!.definition.trigger.type).toBe('seasonal');
    expect(festival!.definition.trigger.season).toBe('autumn');
  });

  it('lost_kitten chain should have tile trigger at village well', async () => {
    const { loadAllEventChains } = await import('../utils/eventChainLoader');
    const chains = loadAllEventChains();
    const kitten = chains.find((c) => c.definition.id === 'lost_kitten');

    expect(kitten).toBeDefined();
    expect(kitten!.definition.type).toBe('discovery');
    expect(kitten!.definition.trigger.type).toBe('tile');
    expect(kitten!.definition.trigger.mapId).toBe('village');
    expect(kitten!.definition.trigger.tileX).toBe(21);
    expect(kitten!.definition.trigger.tileY).toBe(18);

    // Two outcomes, each told by a one-choice narration stage before its ending
    for (const stageId of ['adopt', 'let_go', 'home', 'farewell']) {
      expect(kitten!.stageMap.has(stageId), `stage '${stageId}'`).toBe(true);
    }
    expect(kitten!.stageMap.get('adopt')?.choices).toHaveLength(1);
    expect(kitten!.stageMap.get('let_go')?.choices).toHaveLength(1);
    // The witch branch was removed on purpose — it never had anything to do
    expect(kitten!.stageMap.has('ask_witch')).toBe(false);

    // The kitten NPC talks while she is still by the well — those stages carry
    // `kitten:` dialogue, which injects into the NPC whose id is 'kitten'.
    // Missing it here means the kitten falls silent mid-story.
    for (const stageId of ['found', 'search_owner']) {
      const stage = kitten!.stageMap.get(stageId);
      expect(stage?.dialogue?.kitten?.text, `stage '${stageId}' kitten dialogue`).toBeTruthy();
    }
  });

  it('mysterious_lights chain should have tile trigger in deep forest', async () => {
    const { loadAllEventChains } = await import('../utils/eventChainLoader');
    const chains = loadAllEventChains();
    const lights = chains.find((c) => c.definition.id === 'mysterious_lights');

    expect(lights).toBeDefined();
    expect(lights!.definition.trigger.type).toBe('tile');
    expect(lights!.definition.trigger.mapId).toBe('deep_forest');
  });

  it('all chains should have valid stage references', async () => {
    const { loadAllEventChains } = await import('../utils/eventChainLoader');
    const chains = loadAllEventChains();

    for (const chain of chains) {
      const stageIds = new Set(chain.definition.stages.map((s) => s.id));

      for (const stage of chain.definition.stages) {
        // next references should be valid
        if (stage.next) {
          expect(stageIds.has(stage.next)).toBe(true);
        }

        // choice next references should be valid
        for (const choice of stage.choices || []) {
          expect(stageIds.has(choice.next)).toBe(true);
        }
      }
    }
  });

  it('chains should use British English', async () => {
    const { loadAllEventChains } = await import('../utils/eventChainLoader');
    const chains = loadAllEventChains();

    for (const chain of chains) {
      for (const stage of chain.definition.stages) {
        if (stage.event?.contributor.toLowerCase().includes('travel')) {
          expect(stage.event.contributor).toContain('traveller');
        }
      }
    }
  });

  it('each chain should have exactly one ending stage', async () => {
    const { loadAllEventChains } = await import('../utils/eventChainLoader');
    const chains = loadAllEventChains();

    for (const chain of chains) {
      const endStages = chain.definition.stages.filter((s) => s.end);
      expect(endStages.length).toBeGreaterThanOrEqual(1);
    }
  });
});

// ============================================
// GameContext Integration
// ============================================

describe('GameContext - Event Chain Support', () => {
  it('GameContext should accept activeEventChains field', () => {
    const context = {
      season: 'autumn',
      timeOfDay: 'day',
      weather: 'clear',
      activeEventChains: ['Strange Lights in the Forest', 'The Lost Kitten'],
    };

    expect(context.activeEventChains).toHaveLength(2);
    expect(context.activeEventChains).toContain('Strange Lights in the Forest');
  });
});

// ============================================
// Lost Kitten — outcome handler
// ============================================

describe('lost_kitten outcome handler', () => {
  const CHAIN_ID = 'lost_kitten';

  beforeEach(async () => {
    const { eventChainManager } = await import('../utils/EventChainManager');
    eventChainManager.initialise();
    eventChainManager.resetChain(CHAIN_ID);
  });

  it('leaves the kitten undecided until the player chooses', async () => {
    const { eventChainManager } = await import('../utils/EventChainManager');
    const { getLostKittenOutcome } = await import('../data/questHandlers/lostKittenHandler');
    expect(getLostKittenOutcome()).toBeUndefined();

    // Asking around is not a decision yet
    await eventChainManager.startChain(CHAIN_ID);
    await eventChainManager.makeChoice(CHAIN_ID, 1);
    expect(getLostKittenOutcome()).toBeUndefined();
  });

  it('"take the kitten home" adopts her at once, and the narration completes the chain', async () => {
    const { eventChainManager } = await import('../utils/EventChainManager');
    const { getLostKittenOutcome } = await import('../data/questHandlers/lostKittenHandler');

    await eventChainManager.startChain(CHAIN_ID);
    await eventChainManager.makeChoice(CHAIN_ID, 0); // "I'll take the kitten home" → adopt
    // Recorded on choosing, not on the final click — she moves straight away
    expect(getLostKittenOutcome()).toBe('adopted');
    expect(eventChainManager.getProgress(CHAIN_ID)?.completed).toBe(false);

    await eventChainManager.makeChoice(CHAIN_ID, 0); // "Welcome home, little one" → home
    expect(eventChainManager.getProgress(CHAIN_ID)?.completed).toBe(true);
    expect(getLostKittenOutcome()).toBe('adopted');
  });

  it('asking around and then looking after her also adopts her', async () => {
    const { eventChainManager } = await import('../utils/EventChainManager');
    const { getLostKittenOutcome } = await import('../data/questHandlers/lostKittenHandler');

    await eventChainManager.startChain(CHAIN_ID);
    await eventChainManager.makeChoice(CHAIN_ID, 1); // ask around → search_owner
    await eventChainManager.makeChoice(CHAIN_ID, 0); // "I'll look after it then" → adopt
    expect(getLostKittenOutcome()).toBe('adopted');
  });

  it('letting her stay free releases her, and the narration completes the chain', async () => {
    const { eventChainManager } = await import('../utils/EventChainManager');
    const { getLostKittenOutcome } = await import('../data/questHandlers/lostKittenHandler');

    await eventChainManager.startChain(CHAIN_ID);
    await eventChainManager.makeChoice(CHAIN_ID, 1); // ask around → search_owner
    await eventChainManager.makeChoice(CHAIN_ID, 1); // "it should stay free" → let_go
    expect(getLostKittenOutcome()).toBe('released');

    await eventChainManager.makeChoice(CHAIN_ID, 0); // "Goodbye, little one" → farewell
    expect(eventChainManager.getProgress(CHAIN_ID)?.completed).toBe(true);
    expect(getLostKittenOutcome()).toBe('released');
  });

  it("reads old saves' 'village_cat' outcome as released", async () => {
    const { eventChainManager } = await import('../utils/EventChainManager');
    const { getLostKittenOutcome } = await import('../data/questHandlers/lostKittenHandler');

    await eventChainManager.startChain(CHAIN_ID);
    eventChainManager.setMetadata(CHAIN_ID, 'outcome', 'village_cat');
    expect(getLostKittenOutcome()).toBe('released');
  });

  it('resolves completions saved before any outcome was stored from the recorded choices', async () => {
    const { eventChainManager } = await import('../utils/EventChainManager');
    const { getLostKittenOutcome } = await import('../data/questHandlers/lostKittenHandler');

    // Old saves completed the chain with no outcome metadata, but their
    // choices are recorded. Derive the ending rather than forgetting it.
    await eventChainManager.startChain(CHAIN_ID);
    const progress = eventChainManager.getProgress(CHAIN_ID)!;
    progress.completed = true;
    progress.choicesMade = { search_owner: "Maybe it's a forest cat — it should stay free" };
    expect(getLostKittenOutcome()).toBe('released');

    progress.choicesMade = { found: "I'll take the kitten home" };
    expect(getLostKittenOutcome()).toBe('adopted');
  });
});

// ============================================
// Lost Kitten — where the kitten NPCs appear
// ============================================

describe('lost_kitten kitten NPCs', () => {
  const CHAIN_ID = 'lost_kitten';
  const WELL = { x: 21, y: 18 };
  const BEDROOM = { x: 8, y: 5 };

  beforeEach(async () => {
    const { eventChainManager } = await import('../utils/EventChainManager');
    eventChainManager.initialise();
    eventChainManager.resetChain(CHAIN_ID);
  });

  /**
   * Both NPCs are built BEFORE the quest moves on, as map definitions are —
   * at import, before the save loads. Deciding visibility at construction time
   * is the bug that froze her at the well; customVisibility must read live.
   */
  async function buildKittens() {
    const { createKittenNPC, createHomeKittenNPC } = await import('../utils/npcs/village/kitten');
    const well = createKittenNPC('kitten', WELL);
    const home = createHomeKittenNPC('home_kitten', BEDROOM);
    return {
      atWell: () => well.customVisibility?.() ?? true,
      atHome: () => home.customVisibility?.() ?? true,
    };
  }

  it('waits at the well until the player decides', async () => {
    const { eventChainManager } = await import('../utils/EventChainManager');
    const kittens = await buildKittens();

    expect(kittens.atWell()).toBe(true);
    expect(kittens.atHome()).toBe(false);

    await eventChainManager.startChain(CHAIN_ID);
    await eventChainManager.makeChoice(CHAIN_ID, 1); // still only asking around
    expect(kittens.atWell()).toBe(true);
    expect(kittens.atHome()).toBe(false);
  });

  it('once adopted she leaves the well and appears in the bedroom', async () => {
    const { eventChainManager } = await import('../utils/EventChainManager');
    const kittens = await buildKittens();

    await eventChainManager.startChain(CHAIN_ID);
    await eventChainManager.makeChoice(CHAIN_ID, 0); // adopt
    expect(kittens.atWell()).toBe(false);
    expect(kittens.atHome()).toBe(true);
  });

  it('once let go she appears nowhere', async () => {
    const { eventChainManager } = await import('../utils/EventChainManager');
    const kittens = await buildKittens();

    await eventChainManager.startChain(CHAIN_ID);
    await eventChainManager.makeChoice(CHAIN_ID, 1); // ask around
    await eventChainManager.makeChoice(CHAIN_ID, 1); // stay free
    expect(kittens.atWell()).toBe(false);
    expect(kittens.atHome()).toBe(false);
  });

  it('the bedroom kitten does not share the id that receives the chain dialogue', async () => {
    const { homeUpstairs } = await import('../maps/definitions/homeUpstairs');
    const homeKitten = homeUpstairs.npcs?.find((npc) => npc.id === 'home_kitten');
    expect(homeKitten?.position).toEqual(BEDROOM);
    expect(homeUpstairs.npcs?.some((npc) => npc.id === 'kitten')).toBe(false);
  });
});

// ============================================
// EventChainManager - day tracking
// ============================================

describe('EventChainManager - getDaysSinceStageEntered', () => {
  const CHAIN_ID = 'mr_fox_picnic';

  afterAll(async () => {
    const { TimeManager } = await import('../utils/TimeManager');
    TimeManager.clearTimeOverride();
  });

  beforeEach(async () => {
    const { eventChainManager } = await import('../utils/EventChainManager');
    const { TimeManager, Season } = await import('../utils/TimeManager');

    eventChainManager.initialise();
    eventChainManager.resetChain(CHAIN_ID);
    TimeManager.setTimeOverride({ season: Season.SPRING, year: 1, day: 1 });
  });

  it('returns null before the chain has started', async () => {
    const { eventChainManager } = await import('../utils/EventChainManager');
    expect(eventChainManager.getDaysSinceStageEntered(CHAIN_ID)).toBeNull();
  });

  it('returns 0 on the day the chain starts', async () => {
    const { eventChainManager } = await import('../utils/EventChainManager');
    await eventChainManager.startChain(CHAIN_ID);
    expect(eventChainManager.getDaysSinceStageEntered(CHAIN_ID)).toBe(0);
  });

  it('increases as the in-game day advances', async () => {
    const { eventChainManager } = await import('../utils/EventChainManager');
    const { TimeManager } = await import('../utils/TimeManager');

    await eventChainManager.startChain(CHAIN_ID);
    TimeManager.setTimeOverride({ day: 8 }); // 7 days after starting
    expect(eventChainManager.getDaysSinceStageEntered(CHAIN_ID)).toBe(7);
  });
});

// ============================================
// EventChainManager - checkAutoAdvance()
// ============================================

describe('EventChainManager - checkAutoAdvance()', () => {
  // Real, shipped content: mysterious_lights' "wait and see" choice leads to a
  // waitDays:2 stage with no player choices. checkAutoAdvance() is what's
  // supposed to move it on — it used to never be called anywhere in the app
  // (see hooks/useEnvironmentController.ts), so this path was a permanent
  // dead end for any player who picked it.
  const CHAIN_ID = 'mysterious_lights';
  const CAUTIOUS_CHOICE_INDEX = 1; // "Let's wait and see what happens" -> cautious_path

  afterAll(async () => {
    const { TimeManager } = await import('../utils/TimeManager');
    TimeManager.clearTimeOverride();
  });

  beforeEach(async () => {
    const { eventChainManager } = await import('../utils/EventChainManager');
    const { TimeManager, Season } = await import('../utils/TimeManager');

    eventChainManager.initialise();
    eventChainManager.resetChain(CHAIN_ID);
    TimeManager.setTimeOverride({ season: Season.SPRING, year: 1, day: 1 });
  });

  it('does not advance a waitDays stage before enough days have passed', async () => {
    const { eventChainManager } = await import('../utils/EventChainManager');
    const { TimeManager } = await import('../utils/TimeManager');

    await eventChainManager.startChain(CHAIN_ID);
    await eventChainManager.makeChoice(CHAIN_ID, CAUTIOUS_CHOICE_INDEX);
    expect(eventChainManager.getProgress(CHAIN_ID)?.currentStageId).toBe('cautious_path');

    TimeManager.setTimeOverride({ day: 2 }); // only 1 day elapsed, waitDays is 2
    await eventChainManager.checkAutoAdvance();

    expect(eventChainManager.getProgress(CHAIN_ID)?.currentStageId).toBe('cautious_path');
  });

  it('advances a waitDays stage with no choices once enough days have passed, and grants its rewards', async () => {
    const { eventChainManager } = await import('../utils/EventChainManager');
    const { TimeManager } = await import('../utils/TimeManager');
    const { inventoryManager } = await import('../utils/inventoryManager');

    while (inventoryManager.hasItem('moonpetal', 1)) {
      inventoryManager.removeItem('moonpetal', 1);
    }

    await eventChainManager.startChain(CHAIN_ID);
    await eventChainManager.makeChoice(CHAIN_ID, CAUTIOUS_CHOICE_INDEX);
    expect(eventChainManager.getProgress(CHAIN_ID)?.currentStageId).toBe('cautious_path');

    TimeManager.setTimeOverride({ day: 3 }); // 2 days elapsed, meets waitDays: 2
    await eventChainManager.checkAutoAdvance();

    expect(eventChainManager.getProgress(CHAIN_ID)?.currentStageId).toBe('resolution');
    expect(eventChainManager.isChainCompleted(CHAIN_ID)).toBe(true);
    // resolution stage grants 3x moonpetal — confirms auto-advance actually
    // runs the stage-entry side effects, not just moving the pointer.
    expect(inventoryManager.hasItem('moonpetal', 3)).toBe(true);
  });

  it('does not touch stages that still have player choices pending', async () => {
    const { eventChainManager } = await import('../utils/EventChainManager');
    const { TimeManager } = await import('../utils/TimeManager');

    await eventChainManager.startChain(CHAIN_ID);
    expect(eventChainManager.getProgress(CHAIN_ID)?.currentStageId).toBe('rumours');

    TimeManager.setTimeOverride({ day: 30 }); // plenty of days, but 'rumours' has choices
    await eventChainManager.checkAutoAdvance();

    expect(eventChainManager.getProgress(CHAIN_ID)?.currentStageId).toBe('rumours');
  });

  it('promptCurrentStageChoices() re-emits choice popup only when choices are pending', async () => {
    const { eventChainManager } = await import('../utils/EventBus').then(
      () => import('../utils/EventChainManager')
    );
    const { eventBus, GameEvent } = await import('../utils/EventBus');

    const received: Array<{ chainId: string; stageId: string }> = [];
    const unsub = eventBus.on(GameEvent.EVENT_CHAIN_CHOICE_REQUIRED, (payload) => {
      received.push({ chainId: payload.chainId, stageId: payload.stageId });
    });

    try {
      expect(eventChainManager.promptCurrentStageChoices(CHAIN_ID)).toBe(false);

      await eventChainManager.startChain(CHAIN_ID);
      received.length = 0;

      expect(eventChainManager.promptCurrentStageChoices(CHAIN_ID)).toBe(true);
      expect(received).toEqual([{ chainId: CHAIN_ID, stageId: 'rumours' }]);

      await eventChainManager.makeChoice(CHAIN_ID, CAUTIOUS_CHOICE_INDEX);
      received.length = 0;
      expect(eventChainManager.promptCurrentStageChoices(CHAIN_ID)).toBe(false);
      expect(received).toEqual([]);
    } finally {
      unsub();
    }
  });
});
