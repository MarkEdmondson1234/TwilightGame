/**
 * The stamina bar floats over the player's head at HUD height. When it counted as
 * part of the HUD it swallowed every tap on whatever the player had just walked up to.
 */
import React from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { StaminaBar } from '../components/StaminaBar';
import { isUIElement } from '../hooks/useMouseControls';
import { Z_HUD } from '../zIndex';

afterEach(cleanup);

it('lets a tap through the stamina bar, but not through a real control', () => {
  const props = { playerPos: { x: 1, y: 1 }, cameraX: 0, cameraY: 0 } as unknown;
  const { container } = render(
    <StaminaBar {...(props as React.ComponentProps<typeof StaminaBar>)} />
  );
  const bars = [...container.querySelectorAll<HTMLElement>('div')].filter(
    (el) => el.style.zIndex === String(Z_HUD)
  );
  expect(bars.length).toBeGreaterThan(0);
  document.elementsFromPoint = () => bars;
  expect(isUIElement(bars[0], 10, 10)).toBe(false);

  const button = document.createElement('div');
  button.style.zIndex = String(Z_HUD);
  document.body.append(button);
  document.elementsFromPoint = () => [...bars, button];
  expect(isUIElement(bars[0], 10, 10)).toBe(true);
  button.remove();
});
