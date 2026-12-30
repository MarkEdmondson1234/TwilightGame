/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import GameUIControls from '../components/GameUIControls';
import PresenceIndicator from '../components/PresenceIndicator';
import HUD from '../components/HUD';
import ChatPanel from '../components/ChatPanel';

vi.mock('../hooks/useTouchDevice', () => ({ useTouchDevice: () => true }));
vi.mock('../utils/AudioManager', () => ({
  audioManager: { hasActiveSound: () => false, playSfx: () => 'sfx', stopSound: () => {} },
}));

afterEach(cleanup);

const controls = {
  isTouchDevice: true,
  showHelpBrowser: false,
  showCollisionBoxes: false,
  onToggleCollisionBoxes: vi.fn(),
  onToggleInventory: vi.fn(),
  onToggleHelpBrowser: vi.fn(),
  onOpenAccount: vi.fn(),
  onOpenBooks: vi.fn(),
  onOpenEmotes: vi.fn(),
};

it('moves chat into the menu and closes the sheet on selection', () => {
  const chat = vi.fn();
  render(<GameUIControls {...controls} compact onOpenChat={chat} />);
  render(
    <ChatPanel
      compact
      isComposing={false}
      onSend={vi.fn()}
      onStartComposing={chat}
      onStopComposing={vi.fn()}
    />
  );
  expect(screen.queryByLabelText('Books')).toBeNull();
  expect(screen.queryByText('Chat')).toBeNull();
  const menu = screen.getByRole('button', { name: 'Menu' });
  fireEvent.click(menu);
  for (const name of ['Books', 'Emotes', 'Help and settings', 'Account']) {
    expect(screen.getByRole('button', { name })).toBeTruthy();
  }
  fireEvent.click(screen.getByRole('button', { name: 'Chat' }));
  expect(chat).toHaveBeenCalledOnce();
  expect(menu.getAttribute('aria-expanded')).toBe('false');
});

it('omits unavailable chat and retains separate tablet controls', () => {
  const { rerender } = render(<GameUIControls {...controls} compact />);
  fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
  expect(screen.queryByText('Chat')).toBeNull();
  rerender(<GameUIControls {...controls} />);
  expect(screen.getByLabelText('Books')).toBeTruthy();
  expect(screen.getByLabelText('Emotes and game icons')).toBeTruthy();
  expect(screen.queryByLabelText('Menu')).toBeNull();
});

it('keeps gold in the tiny status chip while toggling both clocks', () => {
  render(<HUD compact tier="tiny" mapName="Village" />);
  const chip = screen.getByRole('button', { name: /Village/ });
  expect(chip.textContent).toMatch(/\d+:\d\d/);
  expect(screen.queryByAltText('Gold')).toBeNull();
  expect(chip.querySelector('[aria-label="Gold"]')).toBeTruthy();
  fireEvent.click(chip);
  expect(chip.querySelectorAll('svg').length).toBeGreaterThanOrEqual(2);
  fireEvent.click(chip);
  expect(chip.getAttribute('aria-expanded')).toBe('false');
});

it('places friends just below the status chip and keeps the safe-area inset', () => {
  const { container } = render(<PresenceIndicator compact count={1} names={['Sanne']} />);
  const pill = container.firstElementChild as HTMLElement;
  expect(pill.style.top).toContain('56px');
  expect(pill.style.top).toContain('safe-area-inset-top');
});
