import { useEffect, type RefObject } from 'react';
import type { Position } from '../types';
import type { UIState } from './useUIState';
import { noteAction } from '../utils/actionTrail';
import { setReportView } from '../utils/problemReport';

interface ReportViewOptions {
  playerPosRef: RefObject<Position>;
  currentMapId: string;
  heldItemId: string | null;
  activeNPC: string | null;
  ui: UIState;
  /** Rooms where the page, not the canvas, draws the player, so the picture lacks them. */
  playerNotInPicture: boolean;
}

/** Overlays that are open, by name. Help is left out: every report is written from it. */
function openScreens(ui: UIState): string {
  return Object.entries(ui)
    .filter(([name, open]) => open === true && name !== 'helpBrowser')
    .map(([name]) => name)
    .join(', ');
}

/**
 * Tells "Report a problem" what only React knows: which screens are open, what
 * is held, who is being talked to. Also notes changes in the action trail.
 */
export function useReportView(options: ReportViewOptions): void {
  const { playerPosRef, currentMapId, heldItemId, activeNPC, ui, playerNotInPicture } = options;
  const screens = openScreens(ui);
  const { activeShopId, activeMiniGameId } = ui.context;

  useEffect(() => {
    setReportView(() => ({
      position: playerPosRef.current,
      heldItem: heldItemId,
      talkingTo: activeNPC,
      openScreens: screens,
      shop: activeShopId,
      miniGame: activeMiniGameId,
      playerNotInPicture,
    }));
  }, [playerPosRef, heldItemId, activeNPC, screens, activeShopId, activeMiniGameId, playerNotInPicture]);

  useEffect(() => noteAction(`arrived in ${currentMapId}`), [currentMapId]);
  useEffect(() => noteAction(`screens open: ${screens || 'none'}`), [screens]);
  useEffect(() => noteAction(`holding ${heldItemId ?? 'nothing'}`), [heldItemId]);
  useEffect(() => {
    if (activeNPC) noteAction(`talking to ${activeNPC}`);
  }, [activeNPC]);
}
