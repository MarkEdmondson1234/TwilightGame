import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import HomeScreenTip from '../components/HomeScreenTip';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('keeps the iOS instructions available until dismissed and remembers dismissal', () => {
  const saved = new Map<string, string>();
  vi.spyOn(localStorage, 'getItem').mockImplementation((key) => saved.get(key) ?? null);
  vi.spyOn(localStorage, 'setItem').mockImplementation((key, value) => {
    saved.set(key, value);
  });
  vi.stubGlobal('navigator', { userAgent: 'iPhone', platform: 'iPhone' });
  vi.stubGlobal('innerHeight', 260);
  const view = render(<HomeScreenTip />);
  const card = screen.getByRole('region', { name: 'More room to play' });
  expect(card).toHaveTextContent(/Safari.*Chrome.*Share.*Add to Home Screen/);
  expect(card.closest('[data-game-ui]')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
  expect(screen.queryByRole('region')).toBeNull();
  view.unmount();
  render(<HomeScreenTip />);
  expect(screen.queryByRole('region')).toBeNull();
});
