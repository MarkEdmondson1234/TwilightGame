import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';

const hoisted = vi.hoisted(() => ({
  makeChoice: vi.fn(),
  activeChains: [] as Array<{
    chainId: string;
    currentStageId: string;
    startedDay: number;
    stageEnteredDay: number;
    choicesMade: Record<string, string>;
    completed: boolean;
  }>,
  availableChoices: new Map<string, Array<{ text: string; next: string }>>(),
}));

vi.mock('../GameState', () => ({
  gameState: {
    startQuest: vi.fn(),
    isQuestStarted: () => false,
    isQuestCompleted: () => false,
    getQuestData: () => null,
    setQuestData: vi.fn(),
  },
}));
vi.mock('../firebase/safe', () => ({
  getAuthService: () => ({ getState: () => ({ user: null }) }),
}));
vi.mock('../utils/activityLeadStorage', () => ({
  getRememberedActivityLeads: () => [],
  rememberActivityLead: vi.fn(),
}));
vi.mock('../services/diaryService', () => ({
  getDiaryEntries: () => [],
  getDiaryEntriesForNPC: () => [],
  syncDiaryFromFirestore: async () => {},
}));
vi.mock('../utils/readQuestNextSteps', () => ({
  readCookingNextStep: () => undefined,
  readQuestNextStep: () => undefined,
}));
vi.mock('../utils/EventChainManager', async () => {
  const { eventBus: bus, GameEvent: Ev } = await import('../utils/EventBus');
  return {
    eventChainManager: {
      makeChoice: hoisted.makeChoice,
      checkTileTriggers: vi.fn(),
      checkObjectives: vi.fn(),
      getActiveChains: () => hoisted.activeChains,
      getCompletedChains: () => [],
      getAvailableChoices: (id: string) => hoisted.availableChoices.get(id) ?? [],
      getChain: (id: string) => ({
        definition: {
          id,
          title: id === 'mysterious_lights' ? 'Strange Lights in the Forest' : 'Lost Kitten',
          description: 'Quest description',
          type: 'mystery',
          trigger: { type: 'manual' },
          stages: [
            {
              id: 'rumours',
              text: 'Strange lights dance.',
              choices: hoisted.availableChoices.get(id),
            },
          ],
        },
        stageMap: new Map([
          [
            'rumours',
            {
              id: 'rumours',
              text: 'Strange lights dance.',
              choices: hoisted.availableChoices.get(id),
            },
          ],
        ]),
      }),
      promptCurrentStageChoices: (id: string) => {
        const active = hoisted.activeChains.find((c) => c.chainId === id && !c.completed);
        const choices = hoisted.availableChoices.get(id) ?? [];
        if (!active || choices.length === 0) return false;
        bus.emit(Ev.EVENT_CHAIN_CHOICE_REQUIRED, {
          chainId: id,
          stageId: active.currentStageId,
          stageText: 'Strange lights dance.',
          choices,
        });
        return true;
      },
    },
  };
});

import { eventBus, GameEvent } from '../utils/EventBus';
import { useEventChainUI } from '../hooks/useEventChainUI';
import { EventChainPopup } from '../components/EventChainPopup';
import JournalContent from '../components/book/JournalContent';
import { journalTheme } from '../components/book/bookThemes';

const SAMPLE_CHOICES = [
  { text: 'Investigate tonight', next: 'brave_path' },
  { text: 'Wait and see', next: 'cautious_path' },
];

beforeEach(() => {
  hoisted.makeChoice.mockReset();
  hoisted.activeChains = [];
  hoisted.availableChoices.clear();
});

describe('useEventChainUI — FIFO popup queue and modal deferral', () => {
  it('queues concurrent choice popups in FIFO order and deduplicates (chainId, stageId)', () => {
    const { result } = renderHook(() => useEventChainUI());

    act(() => {
      eventBus.emit(GameEvent.EVENT_CHAIN_CHOICE_REQUIRED, {
        chainId: 'mysterious_lights',
        stageId: 'rumours',
        stageText: 'First prompt',
        choices: SAMPLE_CHOICES,
      });
      eventBus.emit(GameEvent.EVENT_CHAIN_CHOICE_REQUIRED, {
        chainId: 'mysterious_lights',
        stageId: 'rumours',
        stageText: 'First prompt',
        choices: SAMPLE_CHOICES,
      });
      eventBus.emit(GameEvent.EVENT_CHAIN_CHOICE_REQUIRED, {
        chainId: 'lost_kitten',
        stageId: 'found',
        stageText: 'Second prompt',
        choices: [
          { text: 'Adopt her', next: 'adopt' },
          { text: 'Let her roam free', next: 'let_go' },
        ],
      });
    });

    expect(result.current.activeChainPopup?.chainId).toBe('mysterious_lights');
    expect(result.current.queuedChainPopupCount).toBe(2);

    act(() => result.current.handleChainChoice(1));
    expect(hoisted.makeChoice).toHaveBeenCalledWith('mysterious_lights', 1);
    expect(result.current.activeChainPopup?.chainId).toBe('lost_kitten');

    act(() => result.current.dismissChainPopup());
    expect(result.current.activeChainPopup).toBeNull();
    expect(result.current.queuedChainPopupCount).toBe(0);
  });

  it('defers queued popups while blocked and clears stale entries on chain advance or reset', () => {
    const { result, rerender } = renderHook(
      ({ blocked }: { blocked: boolean }) => useEventChainUI({ blocked }),
      { initialProps: { blocked: true } }
    );

    act(() => {
      eventBus.emit(GameEvent.EVENT_CHAIN_CHOICE_REQUIRED, {
        chainId: 'mysterious_lights',
        stageId: 'rumours',
        stageText: 'Deferred prompt',
        choices: SAMPLE_CHOICES,
      });
    });

    expect(result.current.activeChainPopup).toBeNull();
    expect(result.current.queuedChainPopupCount).toBe(1);

    rerender({ blocked: false });
    expect(result.current.activeChainPopup?.chainId).toBe('mysterious_lights');

    act(() => {
      eventBus.emit(GameEvent.EVENT_CHAIN_UPDATED, {
        chainId: 'mysterious_lights',
        stageId: 'brave_path',
        action: 'advanced',
      });
    });
    expect(result.current.activeChainPopup).toBeNull();
  });
});

describe('EventChainPopup and Journal recovery', () => {
  it('supports touch/click, number keys, Escape dismissal on multi-choice, and locks single-choice narration', () => {
    const onChoice = vi.fn();
    const onDismiss = vi.fn();

    const { rerender } = render(
      <EventChainPopup
        chainId="mysterious_lights"
        stageText="Strange lights dance."
        choices={SAMPLE_CHOICES}
        onChoice={onChoice}
        onDismiss={onDismiss}
      />
    );

    fireEvent.keyDown(window, { key: '2' });
    expect(onChoice).toHaveBeenCalledWith(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onDismiss).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Investigate tonight' }));
    expect(onChoice).toHaveBeenCalledWith(0);

    onDismiss.mockClear();
    rerender(
      <EventChainPopup
        chainId="lost_kitten"
        stageText="Goodbye, little one."
        choices={[{ text: 'Wave farewell', next: 'farewell' }]}
        onChoice={onChoice}
        onDismiss={onDismiss}
      />
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('reopens a dismissed choice prompt from Journal -> Active Quests and closes the Journal', () => {
    hoisted.activeChains = [
      {
        chainId: 'mysterious_lights',
        currentStageId: 'rumours',
        startedDay: 1,
        stageEnteredDay: 1,
        choicesMade: {},
        completed: false,
      },
    ];
    hoisted.availableChoices.set('mysterious_lights', SAMPLE_CHOICES);

    const onClose = vi.fn();
    const { result: hookResult, rerender: rerenderHook } = renderHook(
      ({ blocked }: { blocked: boolean }) => useEventChainUI({ blocked }),
      { initialProps: { blocked: true } }
    );

    render(<JournalContent theme={journalTheme} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: /Strange Lights in the Forest/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Make your choice' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(hookResult.current.queuedChainPopupCount).toBe(1);
    rerenderHook({ blocked: false });
    expect(hookResult.current.activeChainPopup?.chainId).toBe('mysterious_lights');
  });
});
