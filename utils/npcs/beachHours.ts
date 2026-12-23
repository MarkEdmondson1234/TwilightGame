import { TimeManager } from '../TimeManager';

/** Eugene is awake, and Shella asleep, exactly while the beach shows its night picture. */
export const isBeachNight = (): boolean =>
  TimeManager.isFixedNightWindow(TimeManager.getCurrentTime().hour);
