/**
 * Replies are hidden while the villager's line types itself out. A second chat
 * often opens on the same line as the last one, which is not typed again; the
 * replies then stayed hidden for good, and the only way on was to leave.
 */
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import UnifiedDialogueBox from '../components/dialogue/UnifiedDialogueBox';
import { createStaticNPC } from '../utils/npcs/createNPC';

const npc = createStaticNPC({
  id: 'second_chat_tester',
  name: 'Tester',
  position: { x: 0, y: 0 },
  sprite: '/npc.png',
  dialogue: [
    { id: 'greeting', text: 'Hello!', responses: [{ text: 'Tell me more', nextId: 'more' }] },
    { id: 'more', text: 'That is all.' },
  ],
});
const controls = () =>
  screen
    .getByRole('button', { name: 'Tell me more', hidden: true })
    .closest<HTMLElement>('.dialogue-controls')!;

beforeEach(() => {
  const stored = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  });
  Element.prototype.scrollIntoView ??= () => {};
});

it('offers the replies on every chat, once the line has been said', async () => {
  for (const chat of ['first', 'second', 'third']) {
    render(<UnifiedDialogueBox npc={npc} playerSprite="/player.png" onClose={() => {}} />);
    await waitFor(() => expect(controls(), `${chat} chat`).toBeTruthy());
    if (chat === 'first') expect(controls().style.pointerEvents).toBe('none');
    await waitFor(() => expect(controls().style.pointerEvents, `${chat} chat`).toBe('auto'), {
      timeout: 3000,
    });
    cleanup();
  }
}, 15000);
