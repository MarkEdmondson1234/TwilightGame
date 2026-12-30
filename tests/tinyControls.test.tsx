/** @vitest-environment jsdom */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import QuickSlotBar from '../components/QuickSlotBar';
import TouchControls from '../components/TouchControls';
import { useTouchIdle } from '../hooks/useTouchIdle';
import { takeMovementHint } from '../utils/dpadPreference';
import { getTouchLayout } from '../utils/touchLayout';
import { TIMING } from '../constants';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const items = Array.from({ length: 9 }, (_, i) => ({
  id: String(i),
  name: 'Apple',
  icon: '🍎',
  quantity: 1,
}));
const select = vi.fn();
const menu = vi.fn();
function Controls({ selected = 8, height = 260 }) {
  const layout = getTouchLayout(height, true);
  const idle = useTouchIdle(layout.tier !== 'regular');
  return (
    <>
      <TouchControls
        tier={layout.tier}
        idle={idle}
        onDirectionPress={vi.fn()}
        onDirectionRelease={vi.fn()}
      />
      <QuickSlotBar
        isTouchDevice
        touchLayout={layout}
        idle={idle}
        items={items}
        selectedSlot={selected}
        onSlotClick={select}
        onSlotContextMenu={menu}
      />
    </>
  );
}

it('offers the movement hint only once per device when the pad defaults to hidden', () => {
  const stored = new Map<string, string>();
  vi.spyOn(window.localStorage, 'getItem').mockImplementation((key) => stored.get(key) ?? null);
  vi.spyOn(window.localStorage, 'setItem').mockImplementation((key, value) => {
    stored.set(key, value);
  });
  expect(takeMovementHint('compact')).toBe(false);
  expect(takeMovementHint('tiny')).toBe(true);
  expect(takeMovementHint('tiny')).toBe(false);
});

const slot = (number: number) =>
  screen.getByRole('button', { name: new RegExp('^Slot ' + number + ':') });

it('keeps the original inventory indices for taps and holds in both views', () => {
  vi.useFakeTimers();
  const view = render(<Controls />);
  expect(screen.queryByLabelText('Movement')).toBeNull();
  expect(screen.getAllByRole('button', { name: /^Slot/ })).toHaveLength(5);
  expect(slot(9).getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(slot(9));
  expect(select).toHaveBeenCalledWith(8);
  const point = { clientX: 120, clientY: 210 };
  for (const number of [9, 7]) {
    if (number === 7) fireEvent.click(screen.getByRole('button', { name: 'Show all quick slots' }));
    fireEvent.touchStart(slot(number), { touches: [point] });
    act(() => vi.advanceTimersByTime(TIMING.LONG_PRESS_MS));
    fireEvent.touchEnd(slot(number));
    fireEvent.click(slot(number));
    expect(menu).toHaveBeenLastCalledWith(number - 1, point);
  }
  expect(select).toHaveBeenCalledTimes(1);
  expect(screen.getAllByRole('button', { name: /^Slot/ })).toHaveLength(9);
  view.rerender(<Controls selected={6} />);
  fireEvent.click(screen.getByRole('button', { name: 'Show fewer quick slots' }));
  expect(slot(7).getAttribute('aria-pressed')).toBe('true');
  expect(screen.queryByLabelText(/^Slot 9:/)).toBeNull();
});

it('fades after release, leaves the held item clear and wakes on a touch anywhere', () => {
  vi.useFakeTimers();
  const view = render(<Controls height={390} />);
  const pad = screen.getByLabelText('Movement').parentElement!;
  fireEvent.touchStart(document.body, { touches: [{}] });
  act(() => vi.advanceTimersByTime(5000));
  expect(pad.style.opacity).not.toBe('0.4');
  fireEvent.touchEnd(document.body);
  act(() => vi.advanceTimersByTime(4000));
  expect(pad.style.opacity).toBe('0.4');
  expect(slot(1).style.opacity).toBe('0.4');
  expect(slot(9).style.opacity).not.toBe('0.4');
  fireEvent.touchStart(document.body);
  expect(pad.style.opacity).not.toBe('0.4');
  expect(slot(1).style.opacity).not.toBe('0.4');
  view.rerender(<Controls height={768} />);
  act(() => vi.advanceTimersByTime(5000));
  expect(pad.style.opacity).not.toBe('0.4');
});

it.each([
  ['0', false],
  ['1', true],
] as const)(
  'respects a saved D-pad setting of %s after reloading on any tier',
  async (value, hidden) => {
    vi.spyOn(window.localStorage, 'getItem').mockImplementation((key) =>
      key === 'twilight.touch.dpadHidden' ? value : null
    );
    vi.resetModules();
    const preference = await import('../utils/dpadPreference');
    expect(preference.isDpadHidden('tiny')).toBe(hidden);
    expect(preference.isDpadHidden('regular')).toBe(hidden);
    expect(preference.takeMovementHint('tiny')).toBe(false);
  }
);
