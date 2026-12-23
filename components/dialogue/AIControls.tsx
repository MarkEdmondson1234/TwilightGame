/**
 * AIControls - AI dialogue suggestion buttons and custom input
 *
 * Renders AI-generated suggestion buttons, a custom text input,
 * and the way back to scripted conversation. Leaving is the frame's own button.
 */

import React, { useRef, useEffect } from 'react';

interface AIControlsProps {
  suggestions: string[];
  isLoading: boolean;
  isStreaming: boolean;
  showCustomInput: boolean;
  inputText: string;
  pendingSendToBed: boolean;
  onSendMessage: (message: string) => void;
  onToggleCustomInput: (show: boolean) => void;
  onInputChange: (text: string) => void;
  onSwitchToScripted: () => void;
  onClose: () => void;
}

const AIControls: React.FC<AIControlsProps> = ({
  suggestions,
  isLoading,
  isStreaming,
  showCustomInput,
  inputText,
  pendingSendToBed,
  onSendMessage,
  onToggleCustomInput,
  onInputChange,
  onSwitchToScripted,
  onClose,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = isLoading || isStreaming;

  useEffect(() => {
    if (showCustomInput) inputRef.current?.focus();
  }, [showCustomInput]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSendMessage(inputText);
    }
    if (e.key === 'Escape') {
      if (showCustomInput) onToggleCustomInput(false);
      else onClose();
    }
  };

  if (showCustomInput) {
    return (
      <div className="dialogue-controls dialogue-typing">
        <input
          ref={inputRef}
          type="text"
          value={inputText}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Speak your mind..."
          disabled={busy}
        />
        <button
          onClick={() => onSendMessage(inputText)}
          disabled={busy || !inputText.trim()}
          className="dialogue-reply"
        >
          Send
        </button>
        <button
          onClick={() => onToggleCustomInput(false)}
          className="dialogue-reply dialogue-reply-soft"
        >
          Cancel
        </button>
      </div>
    );
  }
  if (pendingSendToBed) return null;

  return (
    <div data-dialogue-choices className="dialogue-controls dialogue-replies">
      {!busy &&
        suggestions.map((suggestion, index) => (
          <button key={index} onClick={() => onSendMessage(suggestion)} className="dialogue-reply">
            {suggestion}
          </button>
        ))}
      <button
        onClick={() => onToggleCustomInput(true)}
        className="dialogue-reply dialogue-reply-soft"
        disabled={busy}
      >
        Ask something else...
      </button>
      <button onClick={onSwitchToScripted} className="dialogue-continue">
        ← Return to conversation
      </button>
    </div>
  );
};

export default AIControls;
