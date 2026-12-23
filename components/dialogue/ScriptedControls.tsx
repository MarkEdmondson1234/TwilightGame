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
    if (response.hiddenIfAnyDomainStarted) {
      const masteredCount = cookingManager.getMasteredDomainCount();
      const unlockedRecipes = cookingManager.getUnlockedRecipes();
      const hasStarted = unlockedRecipes.some(
        (r) => r.category === 'savoury' || r.category === 'dessert' || r.category === 'baking'
      );
      if (hasStarted && masteredCount < 3) return false;
    }
    if (response.hiddenIfHasEasel) {
      if (decorationManager.getHasEasel()) return false;
    }
    return true;
  });
}

const ContinueButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button onClick={onClick} className="dialogue-continue">
    Click to continue <img src={uiAssets.panel_arrow} alt="" />
  </button>
);

const ScriptedControls: React.FC<ScriptedControlsProps> = ({
  dialogue,
  canUseAI,
  onResponse,
  onClose,
}) => {
  const filtered = filterResponses(dialogue.responses);

  if (filtered.length === 0 && !canUseAI) {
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
      {canUseAI && (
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
