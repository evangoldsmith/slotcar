// Every track in the game, and the one a race uses when none is asked for.

import type { TrackDefinition } from '../track';
import { demoTrack } from './demoTrack';
import { desertCanyonRun } from './desertCanyonRun';
import { harborStreetCircuit } from './harborStreetCircuit';
import { pinewoodPark } from './pinewoodPark';
import { summitHillClimb } from './summitHillClimb';
import { theLivingRoom } from './theLivingRoom';
import { themePark } from './themePark';

export const TRACKS: readonly TrackDefinition[] = [
  pinewoodPark,
  summitHillClimb,
  harborStreetCircuit,
  desertCanyonRun,
  theLivingRoom,
  themePark,
  demoTrack,
];
/** The tracks a quick race can be run on, in menu order. */
export const RACE_TRACKS: readonly TrackDefinition[] = [
  pinewoodPark,
  summitHillClimb,
  harborStreetCircuit,
  desertCanyonRun,
  theLivingRoom,
  themePark,
];
/**
 * The tracks a car's rating is measured on. Kept to the first three so
 * adding a track never moves a car between classes.
 */
export const RATING_TRACKS: readonly TrackDefinition[] = [
  pinewoodPark,
  summitHillClimb,
  harborStreetCircuit,
];
export const DEFAULT_TRACK_ID = pinewoodPark.id;

/** The track with this id, or the default track if there is none. */
export function findTrack(id: string | null): TrackDefinition {
  return TRACKS.find((t) => t.id === id) ?? pinewoodPark;
}
