/**
 * The shared-world readout must own up when nobody can see this player. It said
 * "sharing" with nothing in red while "out" stood at 0, so the player nobody
 * could see was told all was well.
 */
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY_PRESENCE_STATS } from '../multiplayer/presenceStatus';

const state = vi.hoisted(() => ({ published: 0, guest: false }));
vi.mock('../firebase/guestAccess', () => ({ isLookingOnly: () => state.guest }));
vi.mock('../firebase/safe', () => ({
  getAuthService: () => ({ getState: () => ({ isAuthenticated: true, user: { uid: 'me' } }) }),
  getCommunityGardenService: () => ({ isActive: () => true }),
  getPresenceService: () => ({
    getStatus: () => ({ available: true, reason: null, uid: 'me', room: 'village' }),
    getStats: () => ({ ...EMPTY_PRESENCE_STATS, subscribers: 1, published: state.published }),
  }),
}));

import SharedWorldStatus from '../components/SharedWorldStatus';

const WARNING = /others cannot see you/;
const show = () => render(<SharedWorldStatus colours={{ text: '', textLight: '', wood: '' }} />);

describe('shared world readout', () => {
  beforeEach(() => Object.assign(state, { published: 0, guest: false }));

  it('warns in red when nothing has been sent', () => {
    show();
    expect(screen.getByText(WARNING).style.color).not.toBe('');
  });

  it('is quiet once a position has gone out', () => {
    state.published = 1;
    show();
    expect(screen.queryByText(WARNING)).toBeNull();
  });

  it('does not warn a guest, who is never shown to others', () => {
    state.guest = true;
    show();
    expect(screen.queryByText(WARNING)).toBeNull();
  });
});
