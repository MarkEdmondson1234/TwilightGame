/** Who sees the grown-up tools, and that a refused invite says why. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const service = vi.hoisted(() => ({
  url: 'https://sign-in.example/my-group' as string | null,
  list: vi.fn(),
  send: vi.fn(),
  groups: vi.fn(),
  share: vi.fn(),
  report: vi.fn(),
}));
vi.mock('../firebase/safe', () => ({
  getAuthService: () => ({ getState: () => ({ user: { getIdToken: async () => 'id-token' } }) }),
}));
vi.mock('../firebase/sunholoAuth', () => ({
  myGroupUrl: () => service.url,
  listInvites: service.list,
  sendInvite: service.send,
  listGroups: service.groups,
  shareWorld: service.share,
}));
vi.mock('../utils/errorReporting', () => ({ reportError: service.report }));
import GrownUpTools from '../components/account/GrownUpTools';

const colours = {
  parchment: '#fff',
  parchmentDark: '#eee',
  parchmentDarker: '#ddd',
  wood: '#855',
  text: '#000',
  textLight: '#333',
};

beforeEach(() => {
  service.url = 'https://sign-in.example/my-group';
  service.list.mockResolvedValue([]);
  service.groups.mockResolvedValue([]);
});
afterEach(() => vi.clearAllMocks());

it('shows children and guests nothing', () => {
  const { container } = render(<GrownUpTools colours={colours} roles={{}} />);
  expect(container).toBeEmptyDOMElement();
  expect(service.list).not.toHaveBeenCalled();
  expect(service.groups).not.toHaveBeenCalled();
});

it('gives a parent the way to their children’s logins, but not invites', () => {
  render(<GrownUpTools colours={colours} roles={{ adult: true }} />);
  expect(screen.getByRole('link')).toHaveAttribute('href', service.url);
  expect(screen.queryByText('Invite a parent or teacher')).toBeNull();
  expect(screen.queryByText(/Who shares the world/)).toBeNull();
});

it('sends an admin’s invite, and explains a refusal without reporting it', async () => {
  render(<GrownUpTools colours={colours} roles={{ admin: true }} />);
  const fill = () => {
    fireEvent.change(screen.getByLabelText('Their name'), { target: { value: 'Sam' } });
    fireEvent.change(screen.getByLabelText('Their email'), { target: { value: 's@example.org' } });
    fireEvent.change(screen.getByLabelText(/Name of their group/), {
      target: { value: 'Class 3' },
    });
    fireEvent.submit(screen.getByLabelText('Their name').closest('form')!);
  };
  service.send.mockResolvedValueOnce({ id: '1' });
  fill();
  expect(await screen.findByText('Invite sent to s@example.org.')).toBeInTheDocument();
  expect(service.send).toHaveBeenCalledWith('id-token', {
    name: 'Sam',
    email: 's@example.org',
    group: 'Class 3',
    locale: 'en',
  });
  service.send.mockRejectedValueOnce(new Error('INVITE_OPEN'));
  fill();
  await waitFor(() =>
    expect(screen.getByRole('status')).toHaveTextContent('already has an invite')
  );
  expect(service.report).not.toHaveBeenCalled();
});

it('lets an admin choose which groups share the world', async () => {
  const adults = [{ name: 'Nora', email: 'n@example.org' }];
  service.groups.mockResolvedValue([
    { id: 'g1', name: 'Nora’s group', shared: false, adults, children: 2 },
    { id: 'g2', name: 'Class 3', shared: true, adults, children: 9 },
  ]);
  render(<GrownUpTools colours={colours} roles={{ admin: true }} />);
  expect(await screen.findByText(/1 waiting/)).toBeInTheDocument();
  service.share.mockResolvedValue({ shared: true });
  fireEvent.click(screen.getByLabelText('Let in Nora’s group'));
  expect(await screen.findByText(/can join in the next time/)).toBeInTheDocument();
  expect(service.share).toHaveBeenCalledWith('id-token', 'g1', true);
  expect(screen.queryByText(/waiting\)/)).toBeNull();

  service.share.mockRejectedValueOnce(new Error('HTTP_502'));
  fireEvent.click(screen.getByLabelText('Take out Class 3'));
  expect(await screen.findByText(/did not work/)).toBeInTheDocument();
  // Still in: the screen never claims more than the service confirmed.
  expect(screen.getByLabelText('Take out Class 3')).toBeInTheDocument();
});
