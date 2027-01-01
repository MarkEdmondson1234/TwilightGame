import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Suspense } from 'react';
import { lazyDevPanel } from '../components/lazyDevPanel';
import SplashScreen from '../components/SplashScreen';
import ChatBubble from '../components/ChatBubble';

const markdownLoaded = vi.hoisted(() => vi.fn());
vi.mock('react-markdown', async (importOriginal) => {
  markdownLoaded();
  return importOriginal();
});

const helpLoaded = vi.hoisted(() => vi.fn());
vi.mock('../components/HelpBrowser', () => {
  helpLoaded();
  throw new Error('Chunk unavailable after deployment');
});

it('keeps chat readable while loading Markdown on demand', async () => {
  expect(markdownLoaded).not.toHaveBeenCalled();
  render(<ChatBubble role="assistant" content="Hello **friend**" />);
  expect(screen.getByText('Hello **friend**')).toBeInTheDocument();
  expect((await screen.findByText('friend')).tagName).toBe('STRONG');
});

it('lets the player return to Play when Help cannot be downloaded', async () => {
  render(<SplashScreen onPlay={() => {}} />);
  expect(helpLoaded).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Help' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Close' }));
  expect(helpLoaded).toHaveBeenCalledOnce();
  expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
});

it('loads a developer panel only when opened and keeps the world mounted', async () => {
  const load = vi.fn(async () => ({ default: () => <div>Debug tools</div> }));
  const Panel = lazyDevPanel(load);
  const view = (open: boolean) => (
    <>
      <div>World</div>
      {open && (
        <Suspense fallback={null}>
          <Panel />
        </Suspense>
      )}
    </>
  );
  const { rerender } = render(view(false));
  const world = screen.getByText('World');
  expect(load).not.toHaveBeenCalled();
  rerender(view(true));
  expect(await screen.findByText('Debug tools')).toBeInTheDocument();
  expect(screen.getByText('World')).toBe(world);
});
