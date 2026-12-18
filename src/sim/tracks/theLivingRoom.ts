// The Living Room: the twistiest track, laid out on a rug around a sofa, a
// coffee table, an armchair, a toy box and a teddy bear, over a ramp resting
// on stacks of books. Its shape, room and furniture live in the JSON file.

import json from '../../../data/tracks/the-living-room.json';
import { pathTrackDefinition } from '../track';
import { parseTrackData } from '../trackData';

export const theLivingRoom = pathTrackDefinition(parseTrackData(json));
