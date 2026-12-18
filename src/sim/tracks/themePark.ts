// Theme Park: a fairground lap built around a three-quarter loop of the
// carousel, under the roller coaster and over a painted midway bridge. Its
// shape, rides and park live in the JSON file.

import json from '../../../data/tracks/theme-park.json';
import { pathTrackDefinition } from '../track';
import { parseTrackData } from '../trackData';

export const themePark = pathTrackDefinition(parseTrackData(json));
