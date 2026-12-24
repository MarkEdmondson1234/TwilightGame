/**
 * What goes with a player's "Report a problem": where they were, what they were
 * doing, and on what. Sending is utils/errorReporting.ts, the picture is
 * utils/reportPicture.ts, the form is components/ReportProblem.tsx.
 *
 * Ids and numbers only. No name, email or chat: tests/problemReport.test.ts
 * fails if one gets in.
 */
import { gameState } from '../GameState';
import { getAuthService } from '../firebase/safe';
import { mapManager } from '../maps/MapManager';
import type { Position } from '../types';
import { readTrail } from './actionTrail';
import { getSlowMinuteRuntimeContext } from './diagnosticsRuntimeContext';
import { sendPlayerReport } from './errorReporting';
import { eventChainManager } from './EventChainManager';
import { getPinnedQuestId } from './pinnedQuest';
import { getSessionState } from './sessionDiagnostics';
import { TimeManager } from './TimeManager';

export const MAX_MESSAGE = 1000;

type Facts = Record<string, string | number | boolean>;

/** What only React knows. Filled in by hooks/useReportView.ts. */
export interface ReportView {
  position: Position;
  heldItem: string | null;
  talkingTo: string | null;
  openScreens: string;
  shop: string | null;
  miniGame: string | null;
  playerNotInPicture: boolean;
}

let readView: (() => ReportView) | null = null;

export function setReportView(read: (() => ReportView) | null): void {
  readView = read;
}

/** One broken manager must not cost the report: it may be the very thing being reported. */
function gather(...parts: Array<() => Facts>): Facts {
  const facts: Facts = {};
  for (const part of parts) {
    try {
      Object.assign(facts, part());
    } catch (error) {
      facts.missing = `${facts.missing ?? ''}${String(error).slice(0, 80)}; `;
    }
  }
  return facts;
}

function whereAndWhen(): Facts {
  const map = mapManager.getCurrentMap();
  const time = TimeManager.getCurrentTime();
  return {
    map: map?.id ?? 'none',
    map_name: map?.name ?? 'none',
    season: time.season,
    day: time.day,
    clock: `${time.hour}:${String(time.minute).padStart(2, '0')}`,
    time_of_day: time.timeOfDay,
  };
}

function whatTheyWereDoing(): Facts {
  const view = readView?.();
  if (!view) return { in_game: false };
  return {
    position: `${view.position.x.toFixed(1)}, ${view.position.y.toFixed(1)}`,
    held_item: view.heldItem ?? 'nothing',
    open_screens: view.openScreens || 'none',
    talking_to: view.talkingTo ?? 'nobody',
    shop: view.shop ?? 'none',
    mini_game: view.miniGame ?? 'none',
    player_missing_from_picture: view.playerNotInPicture,
  };
}

function quests(): Facts {
  const active = eventChainManager.getActiveChains();
  return {
    pinned_quest: getPinnedQuestId() ?? 'none',
    active_quests: active.map((c) => `${c.chainId}: ${c.currentStageId}`).join(', ') || 'none',
  };
}

function session(): Facts {
  const state = getSessionState();
  return {
    build: import.meta.env.VITE_APP_VERSION ?? 'dev',
    minutes_playing: Math.round(state.uptimeMs / 60_000),
    in_the_middle_of: state.inFlight ?? 'nothing',
    resident_texture_mb: state.residentTextureMB ?? 0,
    screen: `${window.innerWidth}x${window.innerHeight}`,
    screen_whole: `${window.screen.width}x${window.screen.height}`,
    pixel_ratio: window.devicePixelRatio || 1,
    touch: navigator.maxTouchPoints > 0,
    installed_app: window.matchMedia?.('(display-mode: standalone)').matches ?? false,
  };
}

export function buildReportContexts(): Record<string, Facts> {
  return {
    what_they_were_doing: gather(whereAndWhen, whatTheyWereDoing, quests, getSlowMinuteRuntimeContext),
    session: gather(session),
    // Numbered fields, because Sentry shows a long list as one unreadable line.
    last_actions: Object.fromEntries(
      readTrail().map((line, i) => [String(i + 1).padStart(2, '0'), line])
    ),
  };
}

/** Escape text for use inside a RegExp. */
const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Take the player's own names and any email address out of what they typed. The
 * form asks them not to write a name, and children do anyway. Other people's
 * names cannot be recognised, which is why reports are never copied anywhere
 * public (.claude/skills/triage-player-reports).
 */
export function cleanMessage(text: string): string {
  let clean = text.trim().slice(0, MAX_MESSAGE);
  clean = clean.replace(/[^\s@]+@[^\s@]+/g, '[email]');
  const names = [
    gameState.getSelectedCharacter()?.name,
    getAuthService().getState().user?.displayName,
  ];
  for (const name of names) {
    const own = name?.trim();
    if (!own || own.length < 2) continue;
    // No lookbehind: older iPads cannot read it.
    const whole = new RegExp(`(^|[^\\p{L}\\p{N}])${literal(own)}(?![\\p{L}\\p{N}])`, 'giu');
    clean = clean.replace(whole, '$1[name]');
  }
  return clean;
}

export async function sendProblemReport(
  text: string,
  picture: Blob | null,
  afterCrash = false
): Promise<void> {
  await sendPlayerReport({
    message: cleanMessage(text),
    picture: picture ? new Uint8Array(await picture.arrayBuffer()) : null,
    contexts: buildReportContexts(),
    afterCrash,
  });
}
