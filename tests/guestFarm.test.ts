/**
 * @vitest-environment node
 *
 * A guest's planting in the village is saved on their device but never sent.
 * After a reload the shared farm arrives, does not know it, and used to clear
 * it as "removed by someone else": a child came back to bare soil.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FarmPlotState, TileType, type FarmPlot } from '../types';

const world = vi.hoisted(() => ({
  guest: true,
  remote: new Map<string, unknown>(),
  arrive: (_plots: Map<string, unknown>) => {},
}));

vi.mock('../firebase/safe', () => ({
  whenFirebaseSettled: async () => true,
  getAuthService: () => ({ getState: () => ({ user: { uid: 'me' }, isAnonymous: world.guest }) }),
  getCommunityGardenService: () => ({
    writePlot: async () => true,
    clearPlot: async () => true,
    startListening: vi.fn(),
    stopListening: vi.fn(),
    onPlotsChanged: (callback: typeof world.arrive) => {
      world.arrive = callback;
      return () => {};
    },
    docToFarmPlot: (doc: unknown) => doc,
  }),
}));
vi.mock('../maps/MapManager', () => ({
  mapManager: {
    getMap: () => ({ grid: Array.from({ length: 5 }, () => Array(5).fill(TileType.SOIL_FALLOW)) }),
  },
}));

import { farmManager } from '../utils/farmManager';

const at = { x: 1, y: 1 };
const plot = (state: FarmPlotState, cropType: string | null = null): FarmPlot => ({
  mapId: 'village',
  position: at,
  state,
  cropType,
  plantedAtDay: 1,
  plantedAtHour: 8,
  lastWateredDay: null,
  lastWateredHour: null,
  stateChangedAtDay: 1,
  stateChangedAtHour: 8,
  plantedAtTimestamp: Date.now(),
  lastWateredTimestamp: null,
  stateChangedAtTimestamp: Date.now(),
  quality: 'normal',
  fertiliserApplied: false,
});

/** Till the plot, save, and come back as the shared farm arrives. */
async function tillThenReload(shared: Map<string, unknown>) {
  farmManager.loadPlots([]);
  farmManager.tillSoil('village', at);
  const saved = JSON.parse(JSON.stringify(farmManager.getAllPlots())) as FarmPlot[];
  await farmManager.stopSharedSync();
  (farmManager as unknown as { dirtySharedPlots: Set<string> }).dirtySharedPlots.clear();
  farmManager.loadPlots(saved);
  await farmManager.startSharedSync();
  world.arrive(shared);
  return farmManager.getPlot('village', at);
}

describe('what a guest does on the shared farm', () => {
  beforeEach(() => vi.stubEnv('VITE_SUNHOLO_AUTH_URL', 'https://sign-in.example'));
  afterEach(async () => {
    await farmManager.stopSharedSync();
    vi.unstubAllEnvs();
  });

  it('is still there after a reload', async () => {
    world.guest = true;
    expect((await tillThenReload(new Map()))?.state).toBe(FarmPlotState.TILLED);
    const theirs = new Map([['village:1:1', plot(FarmPlotState.PLANTED, 'tomato')]]);
    expect((await tillThenReload(theirs))?.state).toBe(FarmPlotState.TILLED);
  });

  it('gives way to the shared farm once they sign in', async () => {
    world.guest = true;
    farmManager.loadPlots([]);
    farmManager.tillSoil('village', at);
    const saved = JSON.parse(JSON.stringify(farmManager.getAllPlots())) as FarmPlot[];
    (farmManager as unknown as { dirtySharedPlots: Set<string> }).dirtySharedPlots.clear();
    farmManager.loadPlots(saved);
    world.guest = false;
    await farmManager.startSharedSync();
    world.arrive(new Map());
    expect(farmManager.getPlot('village', at)?.state).toBe(FarmPlotState.FALLOW);
  });
});
