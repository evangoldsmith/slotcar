// Harbor Street Circuit: back-to-back corners through a seaside town, from
// the hotel hairpin over the tunnel on a raised street, along the harbor
// chicane and through the pool S-bends, between red-and-white barriers. Its
// shape, tunnel, town and scenery live in the JSON file.

import json from '../../../data/tracks/harbor-street-circuit.json';
import { pathTrackDefinition } from '../track';
import { parseTrackData } from '../trackData';

export const harborStreetCircuit = pathTrackDefinition(parseTrackData(json));
