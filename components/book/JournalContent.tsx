import {
  TINY_WREATH_LESSON,
  TINY_WREATH_TITLE,
  readTinyWreathNextStep,
} from '../../utils/tinyWreathLesson';
import {
  PAINTING_LESSON,
  PAINTING_LESSON_TITLE,
  readPaintingNextStep,
} from '../../utils/paintingLesson';
import { gameState } from '../../GameState';
import { getPinnedQuestId, isPinnableQuest, pinQuest } from '../../utils/pinnedQuest';
import { useQuestGuideRefresh } from '../../hooks/useQuestGuideRefresh';
import { readCookingNextStep, readQuestNextStep } from '../../utils/readQuestNextSteps';
import type { QuestNextStep } from '../../utils/questNextSteps';
import { getAuthService } from '../../firebase/safe';
import { readVillageNews, updateVillageNews } from '../../utils/villageNewsStorage';
import { compareNews } from '../../utils/villageNews';
import { rememberActivityLead } from '../../utils/activityLeadStorage';
import type { ActivityLeadId } from '../../utils/activityDiscovery';
import { getRememberedActivityLeads } from '../../utils/activityLeadStorage';
import React, { useMemo, useState, useEffect, useRef } from 'react';
import { type BookThemeConfig } from './bookThemes';
import { type BookChapter, useBookPagination } from '../../hooks/useBookPagination';
import BookSpread from './BookSpread';
import { eventChainManager } from '../../utils/EventChainManager';
import {
  getDiaryEntriesForNPC,
  getDiaryEntries,
  syncDiaryFromFirestore,
} from '../../services/diaryService';
import type { DiaryEntry } from '../../services/diaryService';
import type { EventChainProgress } from '../../utils/eventChainTypes';

interface JournalContentProps {
  theme: BookThemeConfig;
  onClose?: () => void;
}

// Journal chapter types
type JournalChapterId = 'active' | 'completed' | 'conversations' | 'activities' | 'news';

// Unified journal entry type (quests or NPC conversations)
interface JournalEntry {
  id: string;
  type: 'quest' | 'npc';
  title: string;
  subtitle?: string;
  activityLead?: ActivityLeadId;
  nextStep?: QuestNextStep;
  // Quest-specific
  progress?: EventChainProgress;
  stageText?: string;
  progressPercent?: number;
  choicesSummary?: string[];
  hasPendingChoices?: boolean;
  // NPC-specific
  npcId?: string;
  portrait?: string;
  diaryEntries?: DiaryEntry[];
}

const JOURNAL_CHAPTERS: BookChapter<JournalChapterId>[] = [
  { id: 'active', label: 'Active Quests', icon: '📋' },
  { id: 'activities', label: 'Things to try', icon: '🌱' },
  { id: 'news', label: 'Village news', icon: '📜' },
  { id: 'completed', label: 'History', icon: '📜' },
  { id: 'conversations', label: 'Conversations', icon: '💬' },
];

/**
 * Get all NPC IDs that have any conversation data (chat history, memories, or diary entries)
 */
function getNPCIdsWithConversations(): string[] {
  const npcIds = new Set<string>();
  // From chat history / memory system
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;
    if (key.startsWith('ai_chat_')) {
      npcIds.add(key.slice('ai_chat_'.length));
    } else if (key.startsWith('ai_core_')) {
      npcIds.add(key.slice('ai_core_'.length));
    } else if (key.startsWith('ai_memory_')) {
      npcIds.add(key.slice('ai_memory_'.length));
    }
  }
  // From diary entries
  for (const entry of getDiaryEntries()) {
    npcIds.add(entry.npcId);
  }
  return [...npcIds];
}

/**
 * JournalContent - Quest diary and NPC conversation journal
 *
 * Three chapters:
 * - Active Quests: Current quest chains with progress
 * - History: Completed quests with choices made
 * - Conversations: NPC AI conversation summaries
 */
const JournalContent: React.FC<JournalContentProps> = ({ theme, onClose }) => {
  // Counter to force diary data refresh after Firestore sync
  const [diaryRefreshKey, setDiaryRefreshKey] = useState(0);

  const questRevision = useQuestGuideRefresh();

  // Build journal entries for each chapter
  const entriesByChapter = useMemo(() => {
    // Active quests
    const activeQuests: JournalEntry[] = eventChainManager.getActiveChains().map((progress) => {
      const chain = eventChainManager.getChain(progress.chainId);
      const definition = chain?.definition;
      const currentStage = chain?.stageMap.get(progress.currentStageId);
      const nextStep = readQuestNextStep(progress.chainId);
      const pendingChoices =
        typeof eventChainManager.getAvailableChoices === 'function'
          ? eventChainManager.getAvailableChoices(progress.chainId)
          : (currentStage?.choices ?? []);

      return {
        id: progress.chainId,
        type: 'quest' as const,
        title: definition?.title ?? progress.chainId,
        subtitle: nextStep?.action ?? definition?.description,
        progress,
        stageText: currentStage?.text ?? 'In progress...',
        nextStep,
        hasPendingChoices: pendingChoices.length > 0,
      };
    });

    const cookingStep = readCookingNextStep();
    if (cookingStep)
      activeQuests.unshift({
        id: 'cooking_lessons',
        type: 'quest',
        title: 'Cooking with Mum',
        subtitle: cookingStep.action,
        nextStep: cookingStep,
      });

    const paintingStep = readPaintingNextStep();
    if (paintingStep)
      activeQuests.unshift({
        id: PAINTING_LESSON,
        type: 'quest',
        title: PAINTING_LESSON_TITLE,
        subtitle: paintingStep.action,
        nextStep: paintingStep,
      });

    const wreathStep = readTinyWreathNextStep();
    if (wreathStep)
      activeQuests.unshift({
        id: TINY_WREATH_LESSON,
        type: 'quest',
        title: TINY_WREATH_TITLE,
        subtitle: wreathStep.action,
        nextStep: wreathStep,
      });

    // Completed quests
    const completedQuests: JournalEntry[] = eventChainManager
      .getCompletedChains()
      .map((progress) => {
        const chain = eventChainManager.getChain(progress.chainId);
        const definition = chain?.definition;
        const choices = Object.entries(progress.choicesMade).map(([stageId, choiceId]) => {
          const stage = chain?.stageMap.get(stageId);
          const choice = stage?.choices?.find((c) => c.next === choiceId || c.text === choiceId);
          return choice?.text ?? choiceId;
        });

        return {
          id: progress.chainId,
          type: 'quest' as const,
          title: definition?.title ?? progress.chainId,
          subtitle: definition?.description,
          progress,
          progressPercent: 100,
          choicesSummary: choices.length > 0 ? choices : undefined,
        };
      });

    if (gameState.isQuestCompleted(PAINTING_LESSON))
      completedQuests.unshift({
        id: PAINTING_LESSON,
        type: 'quest',
        title: PAINTING_LESSON_TITLE,
        subtitle: 'You made and displayed your own kitchen picture.',
        progressPercent: 100,
      });

    if (gameState.isQuestCompleted('village_crate_trail'))
      completedQuests.unshift({
        id: 'village_crate_trail',
        type: 'quest',
        title: 'The child’s Crate Trail',
        subtitle:
          'You cleared the delivery path. Mary is ready for another game whenever you like.',
        progressPercent: 100,
      });

    if (gameState.isQuestCompleted(TINY_WREATH_LESSON))
      completedQuests.unshift({
        id: TINY_WREATH_LESSON,
        type: 'quest',
        title: TINY_WREATH_TITLE,
        subtitle:
          'You made a wreath of your own. Select it in your bag and place it in a clear spot to display it.',
        progressPercent: 100,
      });

    // NPC conversations
    const npcIds = getNPCIdsWithConversations();
    const conversations: JournalEntry[] = npcIds
      .map((npcId) => {
        const diaryEntries = getDiaryEntriesForNPC(npcId);

        // Skip NPCs with no diary entries
        if (diaryEntries.length === 0) return null;

        // Total exchanges across all diary entries
        const totalExchanges = diaryEntries.reduce((sum, e) => sum + e.exchanges, 0);

        return {
          id: `npc_${npcId}`,
          type: 'npc' as const,
          title: diaryEntries[0].npcName,
          subtitle: `${totalExchanges} exchange${totalExchanges !== 1 ? 's' : ''} over ${diaryEntries.length} day${diaryEntries.length !== 1 ? 's' : ''}`,
          npcId,
          diaryEntries,
        };
      })
      .filter((entry) => entry !== null) as JournalEntry[];

    const newsUid = getAuthService().getState().user?.uid;
    const newsStories = newsUid ? readVillageNews(newsUid).recent : [];
    return {
      news: newsStories.map(
        (story): JournalEntry => ({
          id: story.key,
          type: 'quest',
          title: story.title,
          stageText: story.story,
          subtitle: 'Recent news from other players',
          activityLead: story.lead,
        })
      ),
      activities: getRememberedActivityLeads().map(
        (lead): JournalEntry => ({
          id: lead.id,
          type: 'quest',
          title: lead.title,
          subtitle: lead.invitation,
          stageText: lead.directions,
        })
      ),
      active: activeQuests,
      completed: completedQuests,
      conversations,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- diaryRefreshKey is a version counter: the entries read manager singletons, not React state, so the counter is the invalidation mechanism
  }, [diaryRefreshKey, questRevision]);

  const pagination = useBookPagination(JOURNAL_CHAPTERS, entriesByChapter, 6);

  const openedPin = useRef(false);
  const { findAndSelectItem } = pagination;
  useEffect(() => {
    if (openedPin.current) return;
    openedPin.current = true;
    const pinnedId = getPinnedQuestId();
    if (pinnedId) findAndSelectItem((entry) => entry.id === pinnedId);
  }, [findAndSelectItem]);

  // Sync diary from Firestore when conversations chapter is selected
  useEffect(() => {
    if (pagination.currentChapterId !== 'conversations') return;

    syncDiaryFromFirestore()
      .then(() => {
        // Refresh diary data after sync merges new entries
        setDiaryRefreshKey((k) => k + 1);
      })
      .catch(() => {
        // Silently ignore — localStorage data still shown
      });
  }, [pagination.currentChapterId]);

  const selectedEntry = pagination.selectedItem;

  // Left page: Entry list
  const leftPageContent = (
    <div className="h-full flex flex-col">
      <h2
        className="text-2xl font-bold mb-2 pb-1 border-b"
        style={{
          fontFamily: theme.fontHeading,
          color: theme.textPrimary,
          borderColor: theme.accentPrimary,
        }}
      >
        {pagination.currentChapter?.label}
      </h2>

      <div className="flex-1 space-y-1 overflow-y-auto">
        {pagination.currentPageItems.map((entry, index) => {
          const isSelected = pagination.selectedItemIndex === index;

          return (
            <button
              key={entry.id}
              onClick={() => pagination.selectItem(index)}
              className={`
                w-full text-left px-3 py-2 rounded transition-all duration-150
                ${isSelected ? 'shadow-md' : 'hover:bg-black/5'}
              `}
              style={{
                backgroundColor: isSelected ? `${theme.accentPrimary}30` : 'transparent',
                borderLeft: isSelected
                  ? `3px solid ${theme.accentPrimary}`
                  : '3px solid transparent',
                fontFamily: theme.fontBody,
              }}
            >
              <div className="flex items-center justify-between">
                <span className="font-medium text-lg" style={{ color: theme.textPrimary }}>
                  {entry.type === 'npc' ? '💬 ' : ''}
                  {entry.title}
                </span>
                <span className="text-lg">
                  {entry.type === 'quest' && entry.progressPercent === 100 && (
                    <span style={{ color: theme.masteredColour }}>✓</span>
                  )}
                  {entry.type === 'quest' &&
                    entry.progressPercent !== undefined &&
                    entry.progressPercent < 100 && (
                      <span style={{ color: theme.accentPrimary }}>{entry.progressPercent}%</span>
                    )}
                </span>
              </div>
              {entry.subtitle && (
                <p className="text-lg mt-0.5 truncate" style={{ color: theme.textMuted }}>
                  {entry.subtitle}
                </p>
              )}
            </button>
          );
        })}

        {pagination.currentPageItems.length === 0 && (
          <p className="text-center py-8 italic" style={{ color: theme.textMuted }}>
            {pagination.currentChapterId === 'active'
              ? 'No active quests'
              : pagination.currentChapterId === 'completed'
                ? 'No completed quests yet'
                : pagination.currentChapterId === 'activities'
                  ? 'Explore and chat with your neighbours to find things to try.'
                  : pagination.currentChapterId === 'news'
                    ? 'Sign in and visit the village to hear news. If you are offline, try again when connected.'
                    : 'No NPC conversations yet'}
          </p>
        )}
      </div>

      {/* Stats */}
      <div
        className="mt-3 pt-2 border-t text-lg"
        style={{ borderColor: theme.accentPrimary, color: theme.textMuted }}
      >
        {pagination.currentChapterId === 'news' ? (
          <span>Shared stories, personal adventures</span>
        ) : pagination.currentChapterId === 'activities' ? (
          <span>{entriesByChapter.activities.length} things to try at your own pace</span>
        ) : pagination.currentChapterId === 'conversations' ? (
          <span>
            <span style={{ color: theme.accentPrimary }}>
              {entriesByChapter.conversations.length}
            </span>{' '}
            NPCs spoken to
          </span>
        ) : (
          <span>
            <span style={{ color: theme.accentPrimary }}>{entriesByChapter.active.length}</span>{' '}
            active •{' '}
            <span style={{ color: theme.masteredColour }}>{entriesByChapter.completed.length}</span>{' '}
            completed
          </span>
        )}
      </div>
    </div>
  );

  // Right page: Entry detail
  const rightPageContent = (
    <div className="h-full flex flex-col overflow-y-auto">
      {pagination.currentChapterId === 'news' && (
        <button
          className="p-3 rounded mb-3"
          style={{ background: theme.accentPrimary, color: '#fff' }}
          onClick={() => {
            const uid = getAuthService().getState().user?.uid;
            if (uid)
              updateVillageNews(uid, (state) => ({
                ...state,
                cursor:
                  state.recentCursor &&
                  (!state.cursor || compareNews(state.recentCursor, state.cursor) > 0)
                    ? state.recentCursor
                    : state.cursor,
              }));
          }}
        >
          Mark this news read
        </button>
      )}
      {selectedEntry?.activityLead && (
        <button
          className="p-3 rounded mb-3"
          style={{ background: theme.accentPrimary, color: '#fff' }}
          onClick={() => {
            rememberActivityLead(selectedEntry.activityLead!);
            pagination.goToChapter('activities');
          }}
        >
          Keep this lead in Things to try
        </button>
      )}
      {pagination.currentChapterId === 'active' && selectedEntry?.hasPendingChoices && (
        <button
          type="button"
          className="p-3 rounded mb-3 font-semibold"
          style={{ background: theme.accentPrimary, color: '#fff', minHeight: 44 }}
          onClick={() => {
            const reopened =
              typeof eventChainManager.promptCurrentStageChoices === 'function'
                ? eventChainManager.promptCurrentStageChoices(selectedEntry.id)
                : false;
            if (reopened) {
              onClose?.();
            }
          }}
        >
          Make your choice
        </button>
      )}
      {selectedEntry?.nextStep && isPinnableQuest(selectedEntry.id) && (
        <button
          className="p-3 rounded mb-3"
          style={{ background: theme.accentPrimary, color: '#fff', minHeight: 44 }}
          aria-pressed={getPinnedQuestId() === selectedEntry.id}
          onClick={() => {
            if (isPinnableQuest(selectedEntry.id))
              pinQuest(getPinnedQuestId() === selectedEntry.id ? null : selectedEntry.id);
          }}
        >
          {getPinnedQuestId() === selectedEntry.id
            ? 'Unpin this quest'
            : 'Pin next step while exploring'}
        </button>
      )}
      {selectedEntry ? (
        selectedEntry.type === 'quest' ? (
          <QuestDetailPage entry={selectedEntry} theme={theme} />
        ) : (
          <ConversationDetailPage entry={selectedEntry} theme={theme} />
        )
      ) : (
        <div className="h-full flex items-center justify-center">
          <p className="italic" style={{ color: theme.textMuted }}>
            Select an entry to view details
          </p>
        </div>
      )}
    </div>
  );

  return (
    <BookSpread
      theme={theme}
      leftPageContent={leftPageContent}
      rightPageContent={rightPageContent}
      leftPageNumber={pagination.currentPageIndex + 1}
      totalPages={pagination.totalPages}
      chapters={JOURNAL_CHAPTERS}
      currentChapterId={pagination.currentChapterId}
      onChapterSelect={pagination.goToChapter}
      canGoPrev={pagination.canGoPrev}
      canGoNext={pagination.canGoNext}
      onPrevPage={pagination.prevPage}
      onNextPage={pagination.nextPage}
    />
  );
};

// ============================================================================
// Quest Detail Sub-component
// ============================================================================

const QuestDetailPage: React.FC<{ entry: JournalEntry; theme: BookThemeConfig }> = ({
  entry,
  theme,
}) => (
  <div className="h-full flex flex-col">
    {/* Header */}
    <h3
      className="text-2xl font-bold mb-1"
      style={{ fontFamily: theme.fontHeading, color: theme.textPrimary }}
    >
      {entry.title}
    </h3>
    {entry.subtitle && !entry.nextStep && (
      <p className="text-lg mb-2" style={{ color: theme.textSecondary }}>
        {entry.subtitle}
      </p>
    )}

    {entry.nextStep && (
      <section
        aria-label="Your next step"
        className="p-3 rounded mb-3"
        style={{ backgroundColor: `${theme.accentPrimary}10`, color: theme.textPrimary }}
      >
        <h4 className="font-bold text-lg">Next: {entry.nextStep.action}</h4>
        <p className="text-base mt-1">Where: {entry.nextStep.where}</p>
        <ul className="list-disc pl-5 mt-2 space-y-2 text-base">
          {entry.nextStep.details.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      </section>
    )}

    {/* Progress bar */}
    {entry.progressPercent !== undefined && (
      <div className="mb-3">
        <div className="flex justify-between text-lg mb-1">
          <span style={{ color: theme.textMuted }}>Progress</span>
          <span
            style={{
              color: entry.progressPercent === 100 ? theme.masteredColour : theme.accentPrimary,
            }}
          >
            {entry.progressPercent === 100 ? 'Complete' : `${entry.progressPercent}%`}
          </span>
        </div>
        <div
          className="h-2 rounded-full overflow-hidden"
          style={{ backgroundColor: `${theme.accentPrimary}20` }}
        >
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${entry.progressPercent}%`,
              backgroundColor:
                entry.progressPercent === 100 ? theme.masteredColour : theme.accentPrimary,
            }}
          />
        </div>
      </div>
    )}

    {/* Current stage text */}
    {entry.stageText && (
      <div
        className="p-2 rounded mb-3 text-lg italic"
        style={{
          backgroundColor: `${theme.accentPrimary}10`,
          color: theme.textSecondary,
          borderLeft: `3px solid ${theme.accentPrimary}`,
        }}
      >
        {entry.stageText}
      </div>
    )}

    {/* Choices made (completed quests) */}
    {entry.choicesSummary && entry.choicesSummary.length > 0 && (
      <div className="mt-2">
        <h4 className="text-lg font-bold mb-1" style={{ color: theme.textPrimary }}>
          Choices Made
        </h4>
        <div className="space-y-1">
          {entry.choicesSummary.map((choice, i) => (
            <div
              key={i}
              className="text-lg px-2 py-1 rounded"
              style={{ backgroundColor: `${theme.accentPrimary}10`, color: theme.textSecondary }}
            >
              &bull; {choice}
            </div>
          ))}
        </div>
      </div>
    )}

    {/* Started day */}
    {entry.progress && (
      <div
        className="mt-auto pt-2 border-t text-lg"
        style={{ borderColor: `${theme.accentPrimary}40`, color: theme.textMuted }}
      >
        Started on day {entry.progress.startedDay}
      </div>
    )}
  </div>
);

// ============================================================================
// Conversation Detail Sub-component
// ============================================================================

/**
 * Format a diary entry's game date (e.g. "Summer 14, Year 4")
 * Uses the stored game time fields directly (no timestamp conversion needed)
 */
function formatDiaryGameDate(entry: DiaryEntry): string {
  return `${entry.season} ${entry.day}, Year ${entry.year}`;
}

const ConversationDetailPage: React.FC<{ entry: JournalEntry; theme: BookThemeConfig }> = ({
  entry,
  theme,
}) => {
  const hasDiary = entry.diaryEntries && entry.diaryEntries.length > 0;

  return (
    <div className="h-full flex flex-col">
      {/* NPC header */}
      <h3
        className="text-2xl font-bold mb-1"
        style={{ fontFamily: theme.fontHeading, color: theme.textPrimary }}
      >
        {entry.title}
      </h3>
      {entry.subtitle && (
        <p className="text-lg mb-2" style={{ color: theme.textMuted }}>
          {entry.subtitle}
        </p>
      )}

      {/* Scrollable content area */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-1" style={{ scrollbarWidth: 'thin' }}>
        {/* Diary entries - one per day, newest first */}
        {hasDiary && (
          <div>
            <h4
              className="text-lg font-bold mb-1 pb-1 border-b"
              style={{ color: theme.accentPrimary, borderColor: `${theme.accentPrimary}40` }}
            >
              Diary
            </h4>
            <div className="space-y-2">
              {[...entry.diaryEntries!]
                .sort((a, b) => b.totalDays - a.totalDays)
                .map((de, i) => (
                  <div
                    key={i}
                    className="text-xl p-2 rounded"
                    style={{
                      backgroundColor: `${theme.accentPrimary}08`,
                      borderLeft: `2px solid ${theme.accentPrimary}30`,
                    }}
                  >
                    <div
                      className="mb-1 flex items-center gap-2"
                      style={{ color: theme.textMuted, fontSize: '0.75em' }}
                    >
                      <span>{formatDiaryGameDate(de)}</span>
                      {de.isAISummary && (
                        <span
                          style={{
                            color: theme.accentSecondary,
                            fontStyle: 'italic',
                            opacity: 0.7,
                          }}
                        >
                          AI diary
                        </span>
                      )}
                      {de.exchanges > 1 && (
                        <span style={{ opacity: 0.6 }}>({de.exchanges} exchanges)</span>
                      )}
                    </div>
                    <div
                      className={de.isAISummary ? 'italic' : ''}
                      style={{
                        color: theme.textSecondary,
                        whiteSpace: 'pre-line',
                        lineHeight: '1.5',
                      }}
                    >
                      {de.summary}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* Empty state */}
        {!hasDiary && (
          <div className="flex-1 flex items-center justify-center py-8">
            <p className="italic text-lg" style={{ color: theme.textMuted }}>
              No memories recorded yet
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default JournalContent;
