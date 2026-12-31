import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import MiniGameLocationIndicators from '../components/MiniGameLocationIndicators';

vi.mock('../hooks/useTouchDevice', () => ({ useTouchDevice: () => true }));
vi.mock('../maps/MapManager', () => ({ mapManager: { getMap: () => undefined } }));
vi.mock('../minigames/MiniGameManager', () => ({
  miniGameManager: { checkRequirements: () => ({ canPlay: true }) },
}));
vi.mock('../minigames/registry', () => ({
  getMiniGameLocationsForMap: () => [
    { x: 2, y: 3, def: { id: 'trial', displayName: 'Trial', icon: 'door', colour: 'red' } },
  ],
}));

it('combines the nearby markers when the screen shrinks without player movement', () => {
  const props = { currentMapId: 'test', playerPos: { x: 2, y: 3 } };
  const view = render(<MiniGameLocationIndicators {...props} />);
  expect(view.container.querySelectorAll('.world-ui')).toHaveLength(2);
  view.rerender(<MiniGameLocationIndicators {...props} tiny />);
  expect(view.container.querySelectorAll('.world-ui')).toHaveLength(1);
  expect(screen.getByText('Trial')).toBeTruthy();
});
