import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ canSend: vi.fn(), send: vi.fn(), take: vi.fn() }));
vi.mock('../utils/errorReporting', () => ({
  canSendPlayerReports: mocks.canSend,
  reportError: vi.fn(),
}));
vi.mock('../utils/problemReport', () => ({ MAX_MESSAGE: 1000, sendProblemReport: mocks.send }));
vi.mock('../utils/reportPicture', () => ({ takeReportPicture: mocks.take }));
import ErrorBoundary from '../components/ErrorBoundary';
import ReportProblemButton from '../components/ReportProblem';

const box = () => screen.getByLabelText<HTMLTextAreaElement>('What went wrong?');
const open = () => fireEvent.click(screen.getByText('Report a problem', { selector: 'button' }));
const picture = new Blob(['x'], { type: 'image/jpeg' });

describe('Report a problem', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.canSend.mockReturnValue(true);
    mocks.take.mockResolvedValue(picture);
    URL.createObjectURL = vi.fn(() => 'blob:picture');
    URL.revokeObjectURL = vi.fn();
  });

  it('is not offered when reports cannot be sent', () => {
    mocks.canSend.mockReturnValue(false);
    render(<ReportProblemButton />);
    expect(screen.queryByText('Report a problem')).toBeNull();
  });

  it('keeps the words when sending fails, and after closing, until they are sent', async () => {
    mocks.send.mockRejectedValueOnce(new Error('offline'));
    render(<ReportProblemButton />);
    open();
    fireEvent.change(box(), { target: { value: 'I am stuck' } });
    fireEvent.click(screen.getByText('Send'));
    await screen.findByRole('alert');
    expect(box().value).toBe('I am stuck');

    fireEvent.click(screen.getByText('Close'));
    open();
    expect(box().value).toBe('I am stuck');

    mocks.send.mockResolvedValueOnce(undefined);
    await screen.findByAltText('The game just now');
    fireEvent.click(screen.getByText('Send'));
    await screen.findByText('Sent. Thank you!');
    expect(mocks.send).toHaveBeenLastCalledWith('I am stuck', picture, false);

    fireEvent.click(screen.getByText('Back to the game'));
    open();
    expect(box().value).toBe('');
  });

  it('leaves the picture out when asked', async () => {
    mocks.send.mockResolvedValue(undefined);
    render(<ReportProblemButton />);
    open();
    fireEvent.click(await screen.findByLabelText('Send this picture too'));
    fireEvent.change(box(), { target: { value: 'Hello' } });
    fireEvent.click(screen.getByText('Send'));
    await waitFor(() => expect(mocks.send).toHaveBeenCalledWith('Hello', null, false));
  });

  it('works from the crash screen, without a picture', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.send.mockResolvedValue(undefined);
    const Broken = () => {
      throw new Error('boom');
    };
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>
    );
    open();
    fireEvent.change(box(), { target: { value: 'It stopped' } });
    fireEvent.click(screen.getByText('Send'));
    await waitFor(() => expect(mocks.send).toHaveBeenCalledWith('It stopped', null, true));
    expect(mocks.take).not.toHaveBeenCalled();
  });

  it('keeps key presses from the game while it is open', () => {
    const game = vi.fn();
    window.addEventListener('keydown', game);
    render(<ReportProblemButton />);
    open();
    fireEvent.keyDown(screen.getByText('Close'), { key: 'w' });
    fireEvent.keyDown(screen.getByText('Close'), { key: 'Escape' });
    expect(game).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
    window.removeEventListener('keydown', game);
  });
});
