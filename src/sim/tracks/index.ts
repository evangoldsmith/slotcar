// Every track in the game, and the one a race uses when none is asked for.

import type { TrackDefinition } from '../track';
import { demoTrack } from './demoTrack';
import { pinewoodPark } from './pinewoodPark';

export const TRACKS: readonly TrackDefinition[] = [pinewoodPark, demoTrack];
export const DEFAULT_TRACK_ID = pinewoodPark.id;

/** The track with this id, or the default track if there is none. */
export function findTrack(id: string | null): TrackDefinition {
  return TRACKS.find((t) => t.id === id) ?? pinewoodPark;
}
