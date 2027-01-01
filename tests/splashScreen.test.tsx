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
import { afterEach, beforeAll, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import * as auth from '../firebase/sunholoAuth';
import { shouldAutoResume } from '../utils/homeScreen';
import SplashScreen from '../components/SplashScreen';

describe('SplashScreen', () => {
  // Transform the real Help dependency tree outside the DOM query timeout.
  // lazyOverlays.test.tsx covers a cold import and a missing chunk.
  beforeAll(async () => {
    await import('../components/HelpBrowser');
  }, 20000);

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

  it('opens Help without starting play and returns to the title on close', async () => {
    const onPlay = vi.fn();
    vi.stubGlobal('fetch', async () => new Response('# Getting started'));
    render(<SplashScreen onPlay={onPlay} />);
    fireEvent.click(screen.getByRole('button', { name: 'Help' }));
    const close = await screen.findByRole('button', { name: 'Close' });
    expect(screen.queryByRole('button', { name: 'Play' })).not.toBeInTheDocument();
    expect(onPlay).not.toHaveBeenCalled();
    fireEvent.click(close);
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
  });

  it('keeps Account open on a standalone sign-in return', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    vi.spyOn(auth, 'isReturningFromSignIn').mockReturnValue(true);
    expect(shouldAutoResume(saved)).toBe(false);
    render(<SplashScreen resume={saved} onPlay={() => {}} />);
    expect(await screen.findByText('Account')).toBeInTheDocument();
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

  it('keeps an open page open while the game loads behind it', async () => {
    // App moves the splash to another place in its tree at each loading stage.
    const { unmount } = render(<SplashScreen onPlay={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Account / Multiplayer' }));
    unmount();
    render(<SplashScreen onPlay={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Close' }));
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
  });
});
