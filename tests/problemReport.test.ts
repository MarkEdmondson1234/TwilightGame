/**
 * "Report a problem" sends a child's words off the device. These hold what may
 * go with them: useful facts, and never a name, an email or chat.
 *
 * Runs the real Sentry SDK with a stand-in for the network, because the things
 * that would leak (breadcrumbs, the page address) are added inside the SDK.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.stubEnv('VITE_SENTRY_DSN', 'https://public@sentry.invalid/1');
vi.mock('../firebase/safe', async (original) => ({
  ...(await original<typeof import('../firebase/safe')>()),
  getAuthService: () => ({ getState: () => ({ user: { displayName: 'rosie99', uid: 'uid-1' } }) }),
}));

import * as Sentry from '@sentry/react';
import { gameState } from '../GameState';
import { MAX_TRAIL, noteAction, readTrail, startActionTrail, stopActionTrail } from '../utils/actionTrail';
import { canSendPlayerReports, initErrorReporting, setErrorReportingUser } from '../utils/errorReporting';
import { eventBus, GameEvent } from '../utils/EventBus';
import { buildReportContexts, cleanMessage, sendProblemReport, setReportView } from '../utils/problemReport';

const sent: string[] = [];
let status = 200;
const picture = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], { type: 'image/jpeg' });
if (!picture.arrayBuffer) {
  picture.arrayBuffer = async () => new Uint8Array([0xff, 0xd8, 0xff, 0xe0]).buffer;
}

beforeAll(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, options: { body: string | Uint8Array }) => {
      const { body } = options;
      sent.push(typeof body === 'string' ? body : Buffer.from(body).toString('latin1'));
      return { status, headers: { get: () => null }, text: async () => '' };
    })
  );
  initErrorReporting();
});
beforeEach(() => {
  sent.length = 0;
  status = 200;
  stopActionTrail();
  startActionTrail();
  vi.spyOn(gameState, 'getSelectedCharacter').mockReturnValue({
    characterId: 'character1',
    name: 'Bluebell',
  } as ReturnType<typeof gameState.getSelectedCharacter>);
  setReportView(() => ({
    position: { x: 12.34, y: 5 },
    heldItem: 'tool_hoe',
    talkingTo: 'mum',
    openScreens: 'shopUI',
    shop: 'shop',
    miniGame: null,
    playerNotInPicture: false,
  }));
});
afterEach(() => vi.restoreAllMocks());

const feedback = () => sent.find((body) => body.includes('"type":"feedback"')) ?? '';

describe('a report', () => {
  it('says where they were and what they were doing, with the picture', async () => {
    eventBus.emit(GameEvent.QUEST_STARTED, { questId: 'gardening_quest' });
    setErrorReportingUser('uid-1');
    await sendProblemReport('The hoe does nothing', picture);

    const body = feedback();
    for (const wanted of [
      'The hoe does nothing',
      '"position":"12.3, 5.0"',
      '"held_item":"tool_hoe"',
      '"open_screens":"shopUI"',
      '"talking_to":"mum"',
      '"season"',
      '"build"',
      'quest gardening_quest started',
      '"user":{"id":"uid-1"}',
      '"category":"player_report"',
      '"filename":"screenshot.jpg"',
      '"content_type":"image/jpeg"',
    ])
      expect(body).toContain(wanted);
  });

  it('gathers every fact without one of the managers failing', () => {
    for (const facts of Object.values(buildReportContexts())) expect(facts).not.toHaveProperty('missing');
  });

  it('carries no name, email, chat or page address, even from what Sentry keeps itself', async () => {
    Sentry.addBreadcrumb({ message: 'wave to Marigold' });
    Sentry.setUser({ id: 'uid-1', email: 'mum@example.com', username: 'rosie99' });
    window.history.replaceState(null, '', '/?code=secret-code');
    eventBus.emit(GameEvent.REMOTE_PLAYER_JOINED, { uid: 'uid-2', name: 'Marigold' });
    eventBus.emit(GameEvent.BATTLE_CHEERED, { npcId: 'goblin', name: 'Marigold', stamina: 1 });
    eventBus.emit(GameEvent.NPC_SPOKE, { npcId: 'mum', text: 'Hello Bluebell' });
    await sendProblemReport("I'm bluebell (Rosie99), write to mum@example.com", null);

    const body = feedback();
    expect(body).toContain("I'm [name] ([name]), write to [email]");
    for (const secret of [/bluebell/i, /rosie99/i, /example\.com/, /Marigold/, /uid-2/, /secret-code/, /breadcrumbs/])
      expect(body).not.toMatch(secret);
    expect(body).not.toContain('screenshot.jpg');
  });

  it('fails when Sentry does not accept it, rather than saying it was sent', async () => {
    status = 500;
    await expect(sendProblemReport('Hello', null)).rejects.toThrow('500');
  });
});

it('leaves words that only contain the name alone', () => {
  expect(cleanMessage('The bluebells are gone')).toBe('The bluebells are gone');
});

it('keeps only the last few actions, counting repeats', () => {
  for (let i = 0; i < 100; i++) noteAction(`step ${i}`);
  noteAction('step 99');
  expect(readTrail()).toHaveLength(MAX_TRAIL);
  expect(readTrail().at(-1)).toBe('0s ago: step 99 (2 times)');
});

it('is on only when Sentry is', () => {
  expect(canSendPlayerReports()).toBe(true);
});
