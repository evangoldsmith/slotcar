// Pinewood Park: a figure-8 through the woods with a wooden crossover bridge
// by the lake. Its shape, bridge and scenery live in the JSON file.

import json from '../../../data/tracks/pinewood-park.json';
import { pathTrackDefinition } from '../track';
import { parseTrackData } from '../trackData';

export const pinewoodPark = pathTrackDefinition(parseTrackData(json));
