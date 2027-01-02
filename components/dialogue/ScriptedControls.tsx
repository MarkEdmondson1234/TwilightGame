/**
 * ScriptedControls - Scripted dialogue response buttons
 *
 * Handles response filtering (cooking, quests, decorations, friendships)
 * and renders compact response buttons inside the dialogue frame.
 */

import React from 'react';
import { type DialogueNode, type DialogueResponse } from '../../types';
import { cookingManager } from '../../utils/CookingManager';
import { TimeManager } from '../../utils/TimeManager';
import { decorationManager } from '../../utils/DecorationManager';
import { uiAssets } from '../../assets';

interface ScriptedControlsProps {
  npcId?: string;
  dialogue: DialogueNode;
  canUseAI: boolean;
  onResponse: (response: DialogueResponse | string) => void;
  onClose: () => void;
}

/** Filter responses based on cooking / quest / decoration conditions */
function filterResponses(responses: DialogueResponse[] | undefined): DialogueResponse[] {
  if (!responses) return [];

  return responses.filter((response) => {
    if (response.hiddenIfFireplaceTutorialComplete && cookingManager.isFireplaceTutorialComplete())
      return false;
    if (response.requiredFireplaceTutorialComplete && !cookingManager.isFireplaceTutorialComplete())
      return false;
    if (response.requiredRecipeUnlocked) {
      if (!cookingManager.isRecipeUnlocked(response.requiredRecipeUnlocked)) return false;
    }
    if (response.requiredRecipeMastered) {
      if (!cookingManager.isRecipeMastered(response.requiredRecipeMastered)) return false;
    }
    if (response.hiddenIfRecipeUnlocked) {
      if (cookingManager.isRecipeUnlocked(response.hiddenIfRecipeUnlocked)) return false;
    }
    if (response.hiddenIfRecipeMastered) {
      if (cookingManager.isRecipeMastered(response.hiddenIfRecipeMastered)) return false;
    }
    if (response.requiredDomainMastered) {
      if (!cookingManager.isDomainMastered(response.requiredDomainMastered)) return false;
    }
    if (response.requiredDomainStarted) {
      const recipes = cookingManager.getRecipesByCategory(response.requiredDomainStarted);
      if (!recipes.some((r) => cookingManager.isRecipeUnlocked(r.id))) return false;
    }
    if (response.hiddenIfDomainStarted) {
      const recipes = cookingManager.getRecipesByCategory(response.hiddenIfDomainStarted);
      if (recipes.some((r) => cookingManager.isRecipeUnlocked(r.id))) return false;
    }
    if (response.hiddenIfDomainMastered) {
      if (cookingManager.isDomainMastered(response.hiddenIfDomainMastered)) return false;
    }
    if (response.requiredCookingCourseComplete) {
      if (!cookingManager.isCookingCourseComplete()) return false;
    }
    if (response.hiddenIfCookingCourseComplete) {
      if (cookingManager.isCookingCourseComplete()) return false;
    }
    if (response.requiredSeason) {
      if (TimeManager.getCurrentTime().season.toLowerCase() !== response.requiredSeason)
        return false;
    }
    if (response.hiddenIfHasEasel) {
      if (decorationManager.getHasEasel()) return false;
    }
    return true;
  });
}

const MUM_IDS = new Set([
  'mum_kitchen',
  'mum_home',
  'debug_mum',
  'festival_mum',
  'harvest_feast_mum',
]);
const MAX_REPLIES = 4;
const nextVisit = new Map<string, number>();

function mumGreeting(replies: DialogueResponse[], visit: number, limit: number) {
  // At most two food choices can coincide (more recipes and the autumn lesson).
  const chosen = replies.filter((reply) => reply.topic === 'food');
  const others = replies.filter((reply) => reply.topic !== 'food');
  const crowded =
    replies.length > limit || others.filter((reply) => reply.topic === 'tutorial').length > 1;
  const start = crowded ? visit : 0;
  let hasTutorial = false;
  for (let i = 0; i < others.length && chosen.length < limit; i++) {
    const reply = others[(start + i) % others.length];
    if (reply.topic === 'tutorial') {
      if (hasTutorial) continue;
      hasTutorial = true;
    }
    chosen.push(reply);
  }
  return chosen;
}

const ContinueButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button onClick={onClick} className="dialogue-continue">
    Click to continue <img src={uiAssets.panel_arrow} alt="" />
  </button>
);

const ScriptedControls: React.FC<ScriptedControlsProps> = ({
  npcId,
  dialogue,
  canUseAI,
  onResponse,
  onClose,
}) => {
  const isMum = npcId !== undefined && MUM_IDS.has(npcId);
  const greeting = isMum && dialogue.id === 'greeting';
  // Snapshot once per conversation. Re-rendering the typewriter or replaying
  // effects in StrictMode must not advance the session's rotation.
  const [visit] = React.useState(() => (npcId && nextVisit.get(npcId)) || 0);
  React.useEffect(() => {
    if (greeting && npcId) nextVisit.set(npcId, visit + 1);
  }, [greeting, npcId, visit]);

  const eligible = filterResponses(dialogue.responses);
  const filtered = greeting
    ? mumGreeting(eligible, visit, MAX_REPLIES - Number(canUseAI))
    : eligible;
  // A full lesson menu needs all four slots. Free chat remains on the greeting.
  const showChat = canUseAI && (!isMum || filtered.length < MAX_REPLIES);

  if (filtered.length === 0 && !showChat) {
    return <ContinueButton onClick={onClose} />;
  }

  return (
    <div data-dialogue-choices className="dialogue-replies">
      {/* No scripted responses, only the AI option: still needs a way to finish
          without going into AI chat. */}
      {filtered.length === 0 && <ContinueButton onClick={onClose} />}
      {filtered.map((response, index) => (
        <button key={index} onClick={() => onResponse(response)} className="dialogue-reply">
          {response.text}
        </button>
      ))}
      {showChat && (
        <button
          onClick={() => onResponse('__AI_CHAT__')}
          className="dialogue-reply dialogue-reply-soft"
        >
          Chat freely...
        </button>
      )}
    </div>
  );
};

export default ScriptedControls;
