/** @vitest-environment jsdom */
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import GameUIControls from '../components/GameUIControls';
import HUD from '../components/HUD';
import PresenceIndicator from '../components/PresenceIndicator';
import ChatPanel from '../components/ChatPanel';
import { gameState } from '../GameState';
import { TimeManager, Season, TimeOfDay } from '../utils/TimeManager';
import { clearChatHistory, recordChatMessage } from '../multiplayer/chatHistory';
import { presenceIndicatorTopPx } from '../utils/touchLayout';

let mockIsTouch = true;
vi.mock('../hooks/useTouchDevice', () => ({
  useTouchDevice: () => mockIsTouch,
}));

vi.mock('../utils/AudioManager', () => ({
  audioManager: { hasActiveSound: () => false, playSfx: () => 'sfx', stopSound: () => {} },
}));

afterEach(() => {
  mockIsTouch = true;
  clearChatHistory();
  cleanup();
  vi.restoreAllMocks();
});

describe('GameUIControls top-right aggregation (Phase 2)', () => {
  const baseProps = {
    showHelpBrowser: false,
    onToggleHelpBrowser: vi.fn(),
    onOpenAccount: vi.fn(),
    onOpenBooks: vi.fn(),
    onOpenEmotes: vi.fn(),
    onOpenChat: vi.fn(),
    showCollisionBoxes: false,
    onToggleCollisionBoxes: vi.fn(),
    onToggleInventory: vi.fn(),
  };

  it('keeps separate Books, Emotes and Help buttons on regular touch screens (iPad)', () => {
    render(<GameUIControls {...baseProps} isTouchDevice={true} touchTier="regular" />);

    expect(screen.getByRole('button', { name: 'Books' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Emotes and game icons' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Help and settings' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Menu' })).toBeNull();
  });

  it('keeps desktop controls unchanged', () => {
    render(<GameUIControls {...baseProps} isTouchDevice={false} touchTier="tiny" />);

    expect(screen.getByRole('button', { name: 'Account' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Help and settings' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Menu' })).toBeNull();
  });

  for (const tier of ['compact', 'tiny'] as const) {
    it(`folds top-right buttons into one 44px Menu button and sheet on ${tier} touch screens`, () => {
      const onOpenBooks = vi.fn();
      const onOpenEmotes = vi.fn();
      const onOpenChat = vi.fn();
      const onToggleHelpBrowser = vi.fn();
      const onOpenAccount = vi.fn();

      render(
        <GameUIControls
          {...baseProps}
          isTouchDevice={true}
          touchTier={tier}
          onOpenBooks={onOpenBooks}
          onOpenEmotes={onOpenEmotes}
          onOpenChat={onOpenChat}
          onToggleHelpBrowser={onToggleHelpBrowser}
          onOpenAccount={onOpenAccount}
        />
      );

      // Separate top-row buttons are gone; one Menu button stands in their place.
      expect(screen.queryByRole('button', { name: 'Books' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Emotes and game icons' })).toBeNull();
      const menuButton = screen.getByRole('button', { name: 'Menu' });
      expect(menuButton.className).toContain('w-11');
      expect(menuButton.className).toContain('h-11');

      // Open the sheet and verify all entries are reachable.
      fireEvent.click(menuButton);
      expect(screen.getByRole('dialog', { name: 'Menu' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Books' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Emotes' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Chat' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Help & settings' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Account' })).toBeInTheDocument();

      // Selecting an item invokes its action and closes the sheet.
      fireEvent.click(screen.getByRole('button', { name: 'Chat' }));
      expect(onOpenChat).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('dialog', { name: 'Menu' })).toBeNull();
    });
  }

  it('omits Chat from the sheet when chat is inactive, and shows an unread badge when a message arrives', () => {
    const { rerender } = render(
      <GameUIControls {...baseProps} isTouchDevice={true} touchTier="compact" onOpenChat={undefined} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
    expect(screen.queryByRole('button', { name: 'Chat' })).toBeNull();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Menu' })).toBeNull();

    const onOpenChat = vi.fn();
    rerender(
      <GameUIControls {...baseProps} isTouchDevice={true} touchTier="compact" onOpenChat={onOpenChat} />
    );
    expect(screen.queryByTestId('menu-chat-badge')).toBeNull();

    act(() => {
      recordChatMessage({
        id: 'm1',
        uid: 'friend-1',
        name: 'Sanne',
        text: 'Hello!',
        sentAt: 1000,
        isLocal: false,
      });
    });
    expect(screen.getByTestId('menu-chat-badge')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
    fireEvent.click(screen.getByRole('button', { name: 'Chat' }));
    expect(onOpenChat).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('menu-chat-badge')).toBeNull();
  });
});

describe('HUD status chip and tiny wallet fold-in (Phase 2)', () => {
  const fixedTime = {
    year: 1,
    season: Season.SPRING,
    day: 6,
    totalDays: 6,
    hour: 10,
    minute: 40,
    timeOfDay: TimeOfDay.DAY,
    totalHours: 154,
    daylight: { dawn: 5, sunrise: 6, sunset: 18, dusk: 19 },
  };

  it('merges location, time and sun/moon into a tappable status chip on compact touch screens', () => {
    vi.spyOn(TimeManager, 'getCurrentTime').mockReturnValue(fixedTime);

    render(<HUD mapName="Village" compact={true} touchTier="compact" selectedItemId={null} />);

    // Separate wallet remains on compact (844x390), while clocks collapse into the chip.
    expect(screen.getByAltText('Gold')).toBeInTheDocument();
    const chip = screen.getByRole('button', { name: /Village.*10:40/i });
    expect(chip.textContent).toContain('Village');
    expect(chip.textContent).toContain('10:40');
    expect(chip.textContent).toContain('☀');
    expect(screen.queryByRole('dialog', { name: 'Time and season' })).toBeNull();

    // Tap expands to reveal full clocks and season/day.
    fireEvent.click(chip);
    const expanded = screen.getByRole('dialog', { name: 'Time and season' });
    expect(expanded.textContent).toContain('Spring, Day 6');

    // Escape collapses it back.
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Time and season' })).toBeNull();
  });

  it('folds the gold wallet count into the status chip on tiny touch screens', () => {
    vi.spyOn(TimeManager, 'getCurrentTime').mockReturnValue({
      ...fixedTime,
      hour: 22,
      minute: 5,
      timeOfDay: TimeOfDay.NIGHT,
    });
    const currentGold = gameState.getState().gold;

    render(<HUD mapName="Clover Wood" compact={true} touchTier="tiny" selectedItemId={null} />);

    const chip = screen.getByRole('button', { name: /Clover Wood.*22:05/i });
    expect(chip.textContent).toContain('Clover Wood');
    expect(chip.textContent).toContain('22:05');
    expect(chip.textContent).toContain('☾');
    expect(chip.textContent).toContain(String(currentGold));
    // Only one Gold icon exists, and it lives inside the status chip rather than a separate 44px top-left box.
    const goldIcons = screen.getAllByAltText('Gold');
    expect(goldIcons).toHaveLength(1);
    expect(chip.contains(goldIcons[0])).toBe(true);
  });
});

describe('PresenceIndicator and ChatPanel on small touch screens (Phase 2)', () => {
  it('anchors PresenceIndicator below the status chip instead of hardcoded 104px', () => {
    const { container } = render(
      <PresenceIndicator count={2} names={['Sanne', 'Juniper']} isTouchDevice={true} touchTier="tiny" />
    );
    const wrapper = container.firstElementChild as HTMLElement;
    const expectedTop = presenceIndicatorTopPx(true, 'tiny');
    expect(expectedTop).toBeLessThan(60);
    expect(wrapper.style.top).toContain(`${expectedTop}px`);
    expect(wrapper.style.top).not.toContain('104px');
  });

  it('hides the permanent floating Chat button on compact and tiny touch screens while keeping the composer', () => {
    const { rerender } = render(
      <ChatPanel
        onSend={() => {}}
        isComposing={false}
        onStartComposing={() => {}}
        onStopComposing={() => {}}
        touchTier="compact"
      />
    );
    expect(screen.queryByRole('button', { name: 'Chat' })).toBeNull();

    rerender(
      <ChatPanel
        onSend={() => {}}
        isComposing={true}
        onStartComposing={() => {}}
        onStopComposing={() => {}}
        touchTier="compact"
      />
    );
    expect(screen.getByRole('dialog', { name: 'Chat' })).toBeInTheDocument();

    rerender(
      <ChatPanel
        onSend={() => {}}
        isComposing={false}
        onStartComposing={() => {}}
        onStopComposing={() => {}}
        touchTier="regular"
      />
    );
    expect(screen.getByRole('button', { name: 'Chat' })).toBeInTheDocument();
  });
});
