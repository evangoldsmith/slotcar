// Desert Canyon Run: a speed track through a red-rock canyon, over two
// crests, under a rock arch, through a rock tunnel on the long sweeper and
// over a wooden trestle. Its shape, crests, tunnel and scenery live in the
// JSON file.

import json from '../../../data/tracks/desert-canyon-run.json';
import { pathTrackDefinition } from '../track';
import { parseTrackData } from '../trackData';

export const desertCanyonRun = pathTrackDefinition(parseTrackData(json));
