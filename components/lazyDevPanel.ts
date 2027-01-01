import { lazy, type ComponentType } from 'react';

// A stale tab may request a chunk removed by a deploy. Losing a developer
// panel should never take the game down with it.
export function lazyDevPanel<Props>(load: () => Promise<{ default: ComponentType<Props> }>) {
  return lazy<ComponentType<Props>>(() => load().catch(() => ({ default: () => null })));
}
