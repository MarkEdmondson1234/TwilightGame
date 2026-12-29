/**
 * Smoke test for SplashScreen — the first component test in this repo (the
 * suite has otherwise been logic-level: utils/hooks/data, no React Testing
 * Library renders). Written specifically because Chrome tooling wasn't
 * available this session to visually confirm the new title screen renders —
 * this at least catches a render-time crash (bad import, missing prop,
 * undefined access) and confirms the two interactive paths (Play, Help)
 * actually fire, which typecheck alone wouldn't catch.
 *
 * Uses jsdom (the project default environment).
 */
import { afterEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import * as auth from '../firebase/sunholoAuth';
import { shouldAutoResume } from '../utils/homeScreen';
import SplashScreen from '../components/SplashScreen';

describe('SplashScreen', () => {
  // An open Help page outlives the component on purpose; not the test, though.
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    const close = screen.queryByRole('button', { name: 'Close' });
    if (close) fireEvent.click(close);
  });

  const saved = { detail: 'Spring, day 6', portrait: '/portrait.png' };

  it('only skips the title for installed apps with a Continue card', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    expect(shouldAutoResume(saved)).toBe(false);
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(display-mode: standalone)',
    }));
    expect(shouldAutoResume(saved)).toBe(true);
    expect(shouldAutoResume(null)).toBe(false);
    vi.stubGlobal('matchMedia', undefined);
    vi.stubGlobal('navigator', { standalone: true });
    expect(shouldAutoResume(saved)).toBe(true);
  });

  it('keeps Account open on a standalone sign-in return', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    vi.spyOn(auth, 'isReturningFromSignIn').mockReturnValue(true);
    expect(shouldAutoResume(saved)).toBe(false);
    render(<SplashScreen resume={saved} onPlay={() => {}} />);
    expect(screen.getByText('Account')).toBeInTheDocument();
  });

  it('renders the title and a Play button without throwing', () => {
    render(<SplashScreen onPlay={() => {}} />);
    expect(screen.getByText('Clover Village')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
  });

  it('shows the given location as the title', () => {
    render(<SplashScreen onPlay={() => {}} title="Mushroom Forest" />);
    expect(screen.getByRole('heading', { name: 'Mushroom Forest' })).toBeInTheDocument();
  });

  it('offers Continue in place of Play to a player with a saved game', () => {
    const onPlay = vi.fn();
    const resume = { detail: 'Sanne · Spring, day 6', portrait: '/portrait.png' };
    render(<SplashScreen onPlay={onPlay} resume={resume} />);

    expect(screen.queryByRole('button', { name: 'Play' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Continue.*Sanne · Spring, day 6/ }));

    expect(onPlay).toHaveBeenCalledTimes(1);
  });

  it('calls onPlay when the Play button is clicked', () => {
    const onPlay = vi.fn();
    render(<SplashScreen onPlay={onPlay} />);

    fireEvent.click(screen.getByRole('button', { name: 'Play' }));

    expect(onPlay).toHaveBeenCalledTimes(1);
  });

  it('opens the Help browser in place of the splash when Help is clicked, without calling onPlay', () => {
    const onPlay = vi.fn();
    render(<SplashScreen onPlay={onPlay} />);

    fireEvent.click(screen.getByRole('button', { name: 'Help' }));

    // HelpBrowser rendered instead — its own close control appears, the
    // splash's Play button no longer does, and onPlay was never invoked.
    expect(screen.queryByRole('button', { name: 'Play' })).not.toBeInTheDocument();
    expect(onPlay).not.toHaveBeenCalled();
  });

  it('keeps an open page open while the game loads behind it', () => {
    // App moves the splash to another place in its tree at each loading stage.
    const { unmount } = render(<SplashScreen onPlay={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Account / Multiplayer' }));
    unmount();
    render(<SplashScreen onPlay={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
  });
});
