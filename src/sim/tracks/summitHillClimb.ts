// Summit Hill Climb: switchbacks up a mountain, a summit straight past the
// weather station, and a descent over the start straight on a stone bridge.
// Its shape, terrain, bridge and scenery live in the JSON file.

import json from '../../../data/tracks/summit-hill-climb.json';
import { pathTrackDefinition } from '../track';
import { parseTrackData } from '../trackData';

export const summitHillClimb = pathTrackDefinition(parseTrackData(json));
