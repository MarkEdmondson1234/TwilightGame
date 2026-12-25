/**
 * The last few things the player did, so "it broke" arrives with what came
 * before it. Kept in memory only, and only sent if the player presses Send on
 * "Report a problem".
 *
 * Each line is written here from ids and counts. Never copy an event's text or
 * a person's name into it: this is a children's game and the trail leaves the
 * device. Events about other players are left out for the same reason.
 */
import { eventBus, GameEvent, type EventPayloads } from './EventBus';

export const MAX_TRAIL = 25;

interface Step {
  at: number;
  what: string;
  times: number;
}

let steps: Step[] = [];
let stopListening: (() => void) | null = null;

/** Add a line. The same thing done again straight away is counted, not repeated. */
export function noteAction(what: string): void {
  const last = steps[steps.length - 1];
  if (last?.what === what) {
    last.times++;
    last.at = Date.now();
    return;
  }
  steps.push({ at: Date.now(), what, times: 1 });
  if (steps.length > MAX_TRAIL) steps = steps.slice(-MAX_TRAIL);
}

/** Oldest first, e.g. "12s ago: planted (3 times)". */
export function readTrail(now = Date.now()): string[] {
  return steps.map(({ at, what, times }) => {
    const ago = Math.max(0, Math.round((now - at) / 1000));
    return `${ago}s ago: ${what}${times > 1 ? ` (${times} times)` : ''}`;
  });
}

type Describe<E extends GameEvent> = (payload: EventPayloads[E]) => string | null;

function follow<E extends GameEvent>(event: E, describe: Describe<E>): () => void {
  return eventBus.on(event, (payload) => {
    const what = describe(payload);
    if (what) noteAction(what);
  });
}

/** Start listening. Called once at startup; calling again changes nothing. */
export function startActionTrail(): void {
  if (stopListening) return;
  const stops = [
    follow(GameEvent.FARM_PLOT_CHANGED, (p) => (p.action ? `farm: ${p.action}` : null)),
    follow(GameEvent.FARM_CROP_HARVESTED, (p) => `harvested ${p.cropId}`),
    follow(GameEvent.INVENTORY_CHANGED, (p) => `bag: ${p.action} ${p.itemId ?? 'items'}`),
    follow(GameEvent.PLACED_ITEMS_CHANGED, (p) =>
      p.action && p.action !== 'sync' ? `placed things: ${p.action}` : null
    ),
    follow(GameEvent.STAMINA_ACTIVITY_PERFORMED, (p) => `did ${p.activity}`),
    follow(GameEvent.PLAYER_MILESTONE, (p) => `milestone ${p.milestoneId}`),
    follow(GameEvent.QUEST_STARTED, (p) => `quest ${p.questId} started`),
    follow(GameEvent.QUEST_STAGE_CHANGED, (p) => `quest ${p.questId} at stage ${p.stage}`),
    follow(GameEvent.QUEST_COMPLETED, (p) => `quest ${p.questId} finished`),
    follow(GameEvent.EVENT_CHAIN_UPDATED, (p) => `story ${p.chainId} ${p.action}: ${p.stageId}`),
    follow(GameEvent.FRIENDSHIP_LEVEL_CHANGED, (p) => `friendship ${p.npcId} level ${p.level}`),
    follow(GameEvent.COMBAT_INITIATED, (p) => `fight started: ${p.npcId}`),
    follow(GameEvent.BATTLE_ENDED, (p) => `fight ended: ${p.npcId} ${p.outcome}`),
    follow(GameEvent.DECORATION_CRAFTED, (p) => `made ${p.recipeId}`),
    follow(GameEvent.PAINTING_CREATED, () => 'made a painting'),
    follow(GameEvent.WALLPAPER_APPLIED, (p) => `wallpaper ${p.wallpaperId}`),
    follow(GameEvent.FRUIT_TREE_CHANGED, (p) => `fruit tree ${p.action}`),
    follow(GameEvent.MAP_TILE_CHANGED, () => 'a map tile changed'),
    follow(GameEvent.PHOTO_TAKEN, () => 'took a photo'),
    follow(GameEvent.WEATHER_CHANGED, (p) => `weather ${p.weather}`),
    follow(GameEvent.CLOUD_SYNC_COMPLETED, (p) => `cloud save ${p.success ? 'worked' : 'failed'}`),
  ];
  stopListening = () => stops.forEach((stop) => stop());
}

/** For tests and hot reload. */
export function stopActionTrail(): void {
  stopListening?.();
  stopListening = null;
  steps = [];
}
if (import.meta.hot) import.meta.hot.dispose(stopActionTrail);
