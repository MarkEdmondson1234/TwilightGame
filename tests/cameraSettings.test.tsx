import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import HelpBrowser from '../components/HelpBrowser';
import { getWorldMinZoom } from '../utils/touchLayout';

it('lets a child see more at the short-screen minimum', () => {
  const min = getWorldMinZoom(true, 260, 0.5);
  const onChange = vi.fn();
  render(
    <HelpBrowser
      initialTab="settings"
      onClose={vi.fn()}
      cameraZoom={{ min, value: 1, mobile: true, fittedRoom: false, onChange }}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: /See more/ }));
  expect(onChange).toHaveBeenCalledWith(min);
});
