import { StrictMode } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import HomeScreenCard from '../components/HomeScreenCard';

afterEach(() => vi.unstubAllGlobals());

it('waits for clear play and remembers dismissal across visits on this device', () => {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
  vi.stubGlobal('navigator', { userAgent: 'iPhone' });
  const card = (active: boolean) => (
    <StrictMode>
      <HomeScreenCard active={active} height={260} />
    </StrictMode>
  );
  const view = render(card(false));
  expect(screen.queryByText('Share')).toBeNull();
  view.rerender(card(true));
  expect(screen.getByText('Share')).toBeTruthy();
  expect(screen.getByText('Add to Home Screen')).toBeTruthy();
  expect(values.size).toBe(0);
  fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
  expect(screen.queryByText('Share')).toBeNull();
  view.unmount();
  render(card(true));
  expect(screen.queryByText('Share')).toBeNull();
});
