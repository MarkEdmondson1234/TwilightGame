/** Remember who this player has beaten today, wherever it was, so they are not back at once. */
import { forestDay } from './forestProgress';
import { recordBeaten as recordBeatenInMine } from './mineProgress';

export function recordBeaten(npcId: string, mapId: string | null): void {
  recordBeatenInMine(npcId, mapId);
  forestDay.recordBeaten(npcId, mapId);
}
