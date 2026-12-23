/**
 * UnifiedDialogueBox - Single dialogue component for both scripted and AI modes
 *
 * Replaces the separate DialogueBox and AIDialogueBox with one unified UI.
 * Both scripted and AI messages appear in the same scrollable chat history.
 * Mode switches seamlessly — only the bottom controls area changes.
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { type NPC, type DialogueNode, type DialogueResponse } from '../../types';
import {
  NPC_PERSONAS,
  buildSystemPrompt,
  type GameContext,
  getDialogue,
} from '../../services/dialogueService';
import {
  generateStructuredResponse,
  generateStreamingResponse,
  isAIAvailable,
  type NPCEmotion,
} from '../../services/anthropicClient';
import {
  getHistoryForAPI,
  addToChatHistory,
  getMemoriesForPrompt,
} from '../../services/aiChatHistory';
import { useStreamingDialogue } from '../../hooks/useStreamingDialogue';
import { useChatHistory } from '../../hooks/useChatHistory';
import { TimeManager } from '../../utils/TimeManager';
import { eventBus, GameEvent } from '../../utils/EventBus';
import { gameState } from '../../GameState';
import { getSharedDataService } from '../../firebase/safe';
import { recordConversation, recordScriptedConversation } from '../../services/diaryService';
import { friendshipManager } from '../../utils/FriendshipManager';
import { globalEventManager } from '../../utils/GlobalEventManager';
import { eventChainManager } from '../../utils/EventChainManager';
import { inventoryManager } from '../../utils/inventoryManager';
import { decorationManager } from '../../utils/DecorationManager';

import DialogueFrame from './DialogueFrame';
import DialogueChatHistory from './DialogueChatHistory';
import ScriptedControls from './ScriptedControls';
import AIControls from './AIControls';
import {
  resolveNpcSprite,
  isFarewellMessage,
  getFallbackGreeting,
  getFallbackResponse,
  getDefaultSuggestions,
} from './dialogueHelpers';
import { debugLog } from '../../utils/debugLog';

// ============================================================================
// Types
// ============================================================================

type DialogueMode = 'scripted' | 'ai';

interface UnifiedDialogueBoxProps {
  npc: NPC;
  playerSprite: string;
  onClose: () => void;
  onNodeChange?: (npcId: string, nodeId: string) => string | void;
  onSendToBed?: () => void;
  initialNodeId?: string;
}

// ============================================================================
// Component
// ============================================================================

const UnifiedDialogueBox: React.FC<UnifiedDialogueBoxProps> = ({
  npc,
  playerSprite,
  onClose,
  onNodeChange,
  onSendToBed,
  initialNodeId = 'greeting',
}) => {
  // Mode: scripted (default) or ai
  const [mode, setMode] = useState<DialogueMode>('scripted');

  // Scripted state
  const [currentNodeId, setCurrentNodeId] = useState<string>(initialNodeId);
  const [currentDialogue, setCurrentDialogue] = useState<DialogueNode | null>(null);
  const lastSavedNodeRef = useRef<string>('');

  // AI state
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [inputText, setInputText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pendingSendToBed, setPendingSendToBed] = useState(false);
  const [history, setHistory] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);

  // Shared state
  const [currentEmotion, setCurrentEmotion] = useState<NPCEmotion>('neutral');
  const [typewriterDone, setTypewriterDone] = useState(false);

  // Hooks
  const {
    state: streamState,
    startStreaming,
    handleMetadata,
    handleDialogueChunk,
    handleSuggestions,
    handleComplete,
    handleError,
  } = useStreamingDialogue();

  const {
    chatMessages,
    scrollRef,
    handleScroll,
    scrollToBottom,
    loadHistory,
    addPlayerMessage,
    addAssistantMessage,
    startStreamingMessage,
    updateStreamingMessage,
    finaliseStreamingMessage,
    replaceStreamingWithFallback,
  } = useChatHistory();

  const persona = NPC_PERSONAS[npc.id];
  const canUseAI = isAIAvailable() && persona?.aiEnabled;
  const playerName = gameState.getSelectedCharacter()?.name || 'Traveller';
  const displaySuggestions = streamState.showSuggestions ? streamState.suggestions : suggestions;
  const isActivelyLoading = isLoading || (streamState.isStreaming && !streamState.dialogueText);

  // -------------------------------------------------------------------------
  // Load persisted chat history on mount
  // -------------------------------------------------------------------------

  useEffect(() => {
    loadHistory(npc.id);
    // loadHistory is a stable useCallback, so this re-runs only when the NPC
    // changes — which matters: App renders this box without a key, so it stays
    // mounted across NPC switches and must swap in the new NPC's history.
  }, [loadHistory, npc.id]);

  // Reset to initialNodeId when NPC changes
  useEffect(() => {
    setCurrentNodeId(initialNodeId);
    lastSavedNodeRef.current = '';
  }, [npc.id, initialNodeId]);

  // -------------------------------------------------------------------------
  // Scripted dialogue loading
  // -------------------------------------------------------------------------

  useEffect(() => {
    if (mode !== 'scripted') return;

    const loadDialogue = async () => {
      // Check for greeting redirects BEFORE rendering — prevents a one-frame
      // flash of the greeting node content when the handler redirects to another node
      if (currentNodeId === 'greeting' && onNodeChange) {
        const redirect = onNodeChange(npc.id, currentNodeId);
        if (redirect) {
          onNodeChange(npc.id, redirect);
          setCurrentNodeId(redirect);
          return;
        }
      }

      const dialogue = await getDialogue(npc, currentNodeId);
      setCurrentDialogue(dialogue);

      // Append NPC text as a chat bubble (if not already saved for this node)
      if (dialogue?.text && currentNodeId !== lastSavedNodeRef.current) {
        lastSavedNodeRef.current = currentNodeId;

        // Resolve expression for portrait
        if (dialogue.expression) {
          setCurrentEmotion('neutral'); // Reset — scripted uses expression not emotion
        }

        // addAssistantMessage silently no-ops when this text duplicates the last
        // shown message (e.g. reopening on an unchanged greeting) — no new
        // `typewriter` flag gets set, so the completion callback that reveals the
        // response controls would never fire. Skip hiding the controls in that
        // case rather than waiting on a typewriter animation that isn't coming.
        const lastMessage = chatMessages[chatMessages.length - 1];
        const isDuplicateMessage =
          lastMessage?.role === 'assistant' && lastMessage.content === dialogue.text;

        setTypewriterDone(isDuplicateMessage);
        addAssistantMessage(dialogue.text, undefined, undefined, true);
        addToChatHistory(npc.id, 'assistant', `[${currentNodeId}] ${dialogue.text}`);
      }
    };
    loadDialogue();
  }, [npc, currentNodeId, mode, chatMessages, addAssistantMessage, onNodeChange]);

  /**
   * Share the NPC's latest line, so a player standing nearby sees a snippet
   * above the NPC's head instead of watching you stand still.
   *
   * Watching the message list rather than hooking each addAssistantMessage
   * call: scripted dialogue, AI replies and the offline fallback all land here,
   * and there is exactly one place to get wrong. Streaming placeholders are
   * skipped — publishing every token would be a write per character.
   */
  useEffect(() => {
    const last = chatMessages[chatMessages.length - 1];
    if (!last || last.role !== 'assistant' || last.isStreaming || !last.content) return;
    eventBus.emit(GameEvent.NPC_SPOKE, { npcId: npc.id, text: last.content });
  }, [chatMessages, npc.id]);

  // AI mode: game context
  // -------------------------------------------------------------------------

  const getGameContext = useCallback((): GameContext => {
    const gameTime = TimeManager.getCurrentTime();
    const weather = gameState.getWeather();
    let transformation: string | undefined;
    if (gameState.isFairyForm()) transformation = 'fairy';

    const quests = gameState.getFullState().quests || {};
    const activeQuests: string[] = [];
    const completedQuests: string[] = [];
    for (const [questId, quest] of Object.entries(quests)) {
      if (questId === 'activity_discovery_knowledge' || questId === 'village_news_knowledge') continue;
      const displayName = questId.replace(/_/g, ' ');
      if (quest.completed) completedQuests.push(displayName);
      else if (quest.started) activeQuests.push(displayName);
    }

    const recentGlobalEvents = globalEventManager.getRecentDescriptions(5);
    const friendshipTier = friendshipManager.getFriendshipTier(npc.id);
    const activeEventChains = eventChainManager
      .getActiveChains()
      .map((p) => eventChainManager.getChain(p.chainId)?.definition.title)
      .filter((t): t is string => !!t);

    return {
      season: gameTime.season,
      timeOfDay: gameTime.timeOfDay,
      weather,
      location: 'village',
      transformation,
      activeQuests: activeQuests.length > 0 ? activeQuests : undefined,
      completedQuests: completedQuests.length > 0 ? completedQuests : undefined,
      recentGlobalEvents: recentGlobalEvents.length > 0 ? recentGlobalEvents : undefined,
      activeEventChains: activeEventChains.length > 0 ? activeEventChains : undefined,
      friendshipTier: friendshipTier !== 'stranger' ? friendshipTier : undefined,
    };
  }, [npc.id]);

  // -------------------------------------------------------------------------
  // AI mode: switch to AI + initial greeting
  // -------------------------------------------------------------------------

  const switchToAI = useCallback(async () => {
    setMode('ai');
    setIsLoading(true);

    const persistedHistory = getHistoryForAPI(npc.id, 10);
    setHistory(persistedHistory);

    try {
      const memoriesSection = getMemoriesForPrompt(npc.id, playerName);
      let systemPrompt = buildSystemPrompt(persona, getGameContext());
      if (memoriesSection) systemPrompt = `${systemPrompt}\n\n${memoriesSection}`;

      const gossip = await getSharedDataService().getNPCGossip(npc.id, npc.name);
      if (gossip) systemPrompt = `${systemPrompt}\n\n## Village Gossip\n${gossip}`;

      const openingMessage =
        persistedHistory.length > 0
          ? `Hello again! (${playerName} is returning - you've spoken before, reference past topics naturally)`
          : `Hello! (${playerName} has just entered the conversation for the first time)`;

      const response = await generateStructuredResponse(
        systemPrompt,
        persistedHistory,
        openingMessage
      );

      if (response.error) {
        addAssistantMessage(getFallbackGreeting(persona));
        setSuggestions(getDefaultSuggestions(persona));
      } else {
        addAssistantMessage(response.dialogue, response.emotion, response.action);
        setCurrentEmotion(response.emotion);
        setSuggestions(
          response.suggestions.length > 0 ? response.suggestions : getDefaultSuggestions(persona)
        );
        const full = response.action
          ? `*${response.action}* ${response.dialogue}`
          : response.dialogue;
        addToChatHistory(npc.id, 'assistant', full, playerName);
        setHistory((prev) => [...prev, { role: 'assistant', content: full }]);
      }
    } catch {
      addAssistantMessage(getFallbackGreeting(persona));
      setSuggestions(getDefaultSuggestions(persona));
    } finally {
      setIsLoading(false);
    }
  }, [npc.id, npc.name, persona, playerName, getGameContext, addAssistantMessage]);

  // Conversation summary for diary + shared data
  // -------------------------------------------------------------------------

  const contributeConversationSummary = useCallback(
    (playerMessage: string, npcResponse: string) => {
      const gameTime = TimeManager.getCurrentTime();
      const topic = playerMessage.length > 90 ? playerMessage.slice(0, 87) + '...' : playerMessage;
      const snippet = npcResponse.length > 300 ? npcResponse.slice(0, 297) + '...' : npcResponse;
      const summary = `${playerName}: "${topic}" — ${npc.name}: "${snippet}"`;

      getSharedDataService()
        .addConversationSummary(npc.id, npc.name, topic, summary.slice(0, 1000), 'neutral', {
          season: gameTime.season,
          gameDay: gameTime.day,
        })
        .catch((err) => console.warn('[AI] Failed to contribute conversation summary:', err));

      recordConversation(npc.id, npc.name, playerName, playerMessage, npcResponse).catch((err) =>
        console.warn('[AI] Failed to record diary entry:', err)
      );
    },
    [npc.id, npc.name, playerName]
  );

  // -------------------------------------------------------------------------
  // Scripted response handling
  // -------------------------------------------------------------------------

  const handleScriptedResponse = useCallback(
    (response: DialogueResponse | string) => {
      if (typeof response === 'string') {
        if (response === '__AI_CHAT__') {
          switchToAI();
          return;
        }
        if (response) {
          let target = response;
          if (onNodeChange) {
            const redirect = onNodeChange(npc.id, response);
            if (redirect) target = redirect;
          }
          setCurrentNodeId(target);
        } else {
          onClose();
        }
        return;
      }

      // Add player's response as a chat bubble
      addPlayerMessage(response.text);
      addToChatHistory(npc.id, 'user', response.text);

      // Record to diary
      if (currentDialogue?.text) {
        recordScriptedConversation(
          npc.id,
          npc.name,
          playerName,
          response.text,
          currentDialogue.text
        ).catch(() => {});
      }

      // Process quest actions
      if (response.startsQuest) gameState.startQuest(response.startsQuest);
      if (response.advancesQuest) {
        const stage = gameState.getQuestStage(response.advancesQuest);
        gameState.setQuestStage(response.advancesQuest, stage + 1);
      }
      if (response.completesQuest) gameState.completeQuest(response.completesQuest);
      if (response.setsQuestStage) {
        gameState.setQuestStage(response.setsQuestStage.questId, response.setsQuestStage.stage);
      }
      if (response.givesItems) {
        for (const gift of response.givesItems) {
          inventoryManager.addItem(gift.itemId, gift.quantity);
        }
      }
      if (response.grantsEasel) decorationManager.grantEasel();
      if (response.addsFriendshipPoints && npc?.id) {
        friendshipManager.addPoints(npc.id, response.addsFriendshipPoints, 'dialogue_choice');
      }

      // Navigate to next node
      if (response.nextId) {
        let target = response.nextId;
        if (onNodeChange) {
          const redirect = onNodeChange(npc.id, response.nextId);
          if (redirect) target = redirect;
        }
        setCurrentNodeId(target);
      } else {
        onClose();
      }
    },
    [
      npc.id,
      npc.name,
      currentDialogue,
      onNodeChange,
      onClose,
      playerName,
      switchToAI,
      addPlayerMessage,
    ]
  );

  // -------------------------------------------------------------------------

  // -------------------------------------------------------------------------
  // AI mode: send message
  // -------------------------------------------------------------------------

  const sendAIMessage = useCallback(
    async (message: string) => {
      if (!message.trim() || isLoading || streamState.isStreaming || pendingSendToBed) return;

      if (isFarewellMessage(message)) {
        onClose();
        return;
      }

      addPlayerMessage(message);
      setSuggestions([]);
      setError(null);
      setShowCustomInput(false);
      setInputText('');

      startStreaming();
      startStreamingMessage();
      addToChatHistory(npc.id, 'user', message, playerName);

      let streamedAction: string | undefined;
      let streamedDialogue = '';
      let shouldSendToBedAfter = false;
      let moderationScore = 0;

      try {
        const memoriesSection = getMemoriesForPrompt(npc.id, playerName);
        let systemPrompt = buildSystemPrompt(persona, getGameContext());
        if (memoriesSection) systemPrompt = `${systemPrompt}\n\n${memoriesSection}`;

        getSharedDataService()
          .getNPCGossip(npc.id, npc.name)
          .then((gossip) => {
            if (gossip) debugLog('AI', `Gossip available for ${npc.name}: ${gossip}`);
          });

        await generateStreamingResponse(systemPrompt, history, message, {
          onMetadata: (meta) => {
            handleMetadata(meta);
            streamedAction = meta.action;
            shouldSendToBedAfter = meta.shouldSendToBed;
            moderationScore = meta.moderationScore;
          },
          onDialogueChunk: (chunk, fullText) => {
            handleDialogueChunk(chunk, fullText);
            streamedDialogue = fullText;
          },
          onSuggestions: (sug) => {
            if (!shouldSendToBedAfter) {
              handleSuggestions(sug.length > 0 ? sug : getDefaultSuggestions(persona));
            }
          },
          onComplete: () => {
            handleComplete();
            finaliseStreamingMessage(streamedDialogue, undefined, streamedAction);
            if (streamedAction) setCurrentEmotion(streamState.emotion);

            const full = streamedAction
              ? `*${streamedAction}* ${streamedDialogue}`
              : streamedDialogue;
            if (full) {
              addToChatHistory(npc.id, 'assistant', full, playerName);
              setHistory((prev) => [
                ...prev,
                { role: 'user', content: message },
                { role: 'assistant', content: full },
              ]);
              if (streamedDialogue.length > 50) {
                contributeConversationSummary(message, streamedDialogue);
              }
            }

            if (shouldSendToBedAfter && onSendToBed) {
              debugLog('AI', `Moderation triggered: score ${moderationScore}`);
              setPendingSendToBed(true);
              setTimeout(() => onSendToBed(), 2500);
            }
          },
          onError: async (err) => {
            console.warn('[AI] Streaming failed, falling back to batch:', err);
            handleError(err);

            try {
              const resp = await generateStructuredResponse(systemPrompt, history, message);
              if (!resp.error) {
                replaceStreamingWithFallback(resp.dialogue, resp.emotion, resp.action);
                setCurrentEmotion(resp.emotion);
                setSuggestions(
                  resp.suggestions.length > 0 ? resp.suggestions : getDefaultSuggestions(persona)
                );
                const full = resp.action ? `*${resp.action}* ${resp.dialogue}` : resp.dialogue;
                addToChatHistory(npc.id, 'assistant', full, playerName);
                setHistory((prev) => [
                  ...prev,
                  { role: 'user', content: message },
                  { role: 'assistant', content: full },
                ]);
                if (resp.dialogue.length > 50)
                  contributeConversationSummary(message, resp.dialogue);
                if (resp.shouldSendToBed && onSendToBed) {
                  setPendingSendToBed(true);
                  setSuggestions([]);
                  setTimeout(() => onSendToBed(), 2500);
                }
              } else {
                setError(resp.error);
                replaceStreamingWithFallback(getFallbackResponse(persona));
                setSuggestions(getDefaultSuggestions(persona));
              }
            } catch {
              setError('Failed to get response');
              replaceStreamingWithFallback(getFallbackResponse(persona));
              setSuggestions(getDefaultSuggestions(persona));
            }
          },
        });
      } catch {
        setError('Failed to get response');
        replaceStreamingWithFallback(getFallbackResponse(persona));
        setSuggestions(getDefaultSuggestions(persona));
      }
    },
    [
      isLoading,
      streamState.isStreaming,
      streamState.emotion,
      pendingSendToBed,
      npc.id,
      npc.name,
      persona,
      playerName,
      history,
      onClose,
      onSendToBed,
      getGameContext,
      startStreaming,
      handleMetadata,
      handleDialogueChunk,
      handleSuggestions,
      handleComplete,
      handleError,
      addPlayerMessage,
      startStreamingMessage,
      finaliseStreamingMessage,
      replaceStreamingWithFallback,
      contributeConversationSummary,
    ]
  );

  // -------------------------------------------------------------------------
  // Sync streaming text into chat bubbles
  // -------------------------------------------------------------------------

  useEffect(() => {
    if (streamState.isStreaming && streamState.dialogueText) {
      updateStreamingMessage(streamState.dialogueText, streamState.emotion, streamState.action);
      setCurrentEmotion(streamState.emotion);
    }
  }, [
    streamState.dialogueText,
    streamState.emotion,
    streamState.action,
    streamState.isStreaming,
    updateStreamingMessage,
  ]);

  useEffect(() => {
    if (streamState.isStreaming && streamState.dialogueText) {
      scrollToBottom();
    }
  }, [streamState.dialogueText, streamState.isStreaming, scrollToBottom]);

  // -------------------------------------------------------------------------

  // -------------------------------------------------------------------------
  // Switch back to scripted
  // -------------------------------------------------------------------------

  const switchToScripted = useCallback(() => {
    setMode('scripted');
    setCurrentNodeId('greeting');
    lastSavedNodeRef.current = '';
    setSuggestions([]);
    setShowCustomInput(false);
    setInputText('');
  }, []);

  // -------------------------------------------------------------------------
  // Escape key handler
  // -------------------------------------------------------------------------

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (mode === 'ai' && showCustomInput) {
          setShowCustomInput(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, showCustomInput, onClose]);

  // -------------------------------------------------------------------------
  // Resolve NPC sprite
  // -------------------------------------------------------------------------

  const npcSprite = resolveNpcSprite(
    npc,
    mode === 'scripted' ? currentDialogue?.expression : undefined,
    mode === 'ai' ? currentEmotion : undefined
  );

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  // Don't render until scripted dialogue is loaded (in scripted mode)
  if (mode === 'scripted' && !currentDialogue) return null;

  return (
    <DialogueFrame
      npcName={npc.name}
      npcSprite={npcSprite}
      playerSprite={playerSprite}
      onClose={onClose}
      nameExtra={
        mode === 'ai' ? (
          <span className="ml-2 text-xs text-amber-600 opacity-75">AI</span>
        ) : undefined
      }
    >
      {/* Scrollable chat history */}
      <DialogueChatHistory
        messages={chatMessages}
        scrollRef={scrollRef}
        onScroll={handleScroll}
        npcName={npc.name}
        playerName={playerName}
        isLoading={isActivelyLoading}
        onTypewriterDone={() => setTypewriterDone(true)}
      />

      {/* Controls: scripted or AI (hidden until typewriter finishes) */}
      {mode === 'scripted' && currentDialogue ? (
        <div
          className="dialogue-controls transition-opacity duration-300"
          style={{
            opacity: typewriterDone ? 1 : 0,
            pointerEvents: typewriterDone ? 'auto' : 'none',
          }}
        >
          <ScriptedControls
            dialogue={currentDialogue}
            canUseAI={!!canUseAI}
            onResponse={handleScriptedResponse}
            onClose={onClose}
          />
        </div>
      ) : mode === 'ai' ? (
        <AIControls
          suggestions={displaySuggestions}
          isLoading={isLoading}
          isStreaming={streamState.isStreaming}
          showCustomInput={showCustomInput}
          inputText={inputText}
          pendingSendToBed={pendingSendToBed}
          onSendMessage={sendAIMessage}
          onToggleCustomInput={setShowCustomInput}
          onInputChange={setInputText}
          onSwitchToScripted={switchToScripted}
          onClose={onClose}
        />
      ) : null}

      {/* Error toast */}
      {error && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-red-600/90 text-white px-4 py-2 rounded-lg text-sm">
          {error}
        </div>
      )}
    </DialogueFrame>
  );
};

export default UnifiedDialogueBox;
