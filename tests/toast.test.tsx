/**
 * Messages about what the player just did. They once floated over the player's
 * head and piled up there, hiding the very thing being worked on.
 */
import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Toast, { toastDuration, useToast } from '../components/Toast';

afterEach(() => vi.useRealTimers());

describe('toast messages', () => {
  it('never pile up: the newest two are kept', () => {
    const { result } = renderHook(() => useToast());
    act(() => ['one', 'two', 'three'].forEach((text) => result.current.showToast(text)));
    expect(result.current.messages.map((m) => m.message)).toEqual(['two', 'three']);
  });

  it('stay long enough to read, longer for longer ones, then go', () => {
    vi.useFakeTimers();
    const short = 'Found 2 × Coal';
    expect(toastDuration('x'.repeat(60))).toBeGreaterThan(toastDuration(short));
    const onDismiss = vi.fn();
    render(<Toast messages={[{ id: 7, message: short, type: 'success' }]} onDismiss={onDismiss} />);
    expect(screen.getByRole('status').textContent).toContain(short);
    vi.advanceTimersByTime(toastDuration(short) - 1);
    expect(onDismiss).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onDismiss).toHaveBeenCalledWith(7);
  });
});
