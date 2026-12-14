// The Proving Ground: a short test loop (about 147 units, 8–9 s a lap) laid on
// a workbench, with one of each corner type so every car's limit shows up
// within a lap: a fast 180° sweeper, a tight 180° hairpin and a left-right
// S-bend onto the start straight. Runs clockwise seen from above.
// In M2 tracks move to JSON files.

import type { TrackDefinition } from '../track';

/** Control points before scaling, in travel order from the start line. */
const CONTROL_POINTS: readonly (readonly [number, number])[] = [
  [8, -14], // start/finish, on the top straight
  [16, -14],
  [24.5, -10.5], // fast sweeper (radius about 11)
  [28, -2],
  [24.5, 6.5],
  [16, 10],
  [4, 10], // bottom straight
  [-8, 10],
  [-14, 10],
  [-18.24, 8.24], // hairpin (radius about 7)
  [-20, 4],
  [-18.24, -0.24],
  [-14, -2],
  [-8, -2],
  [-3.76, -3.76], // S-bend: left…
  [-2, -8],
  [-0.24, -12.24], // …then right onto the straight
  [4, -14],
];

const SCALE = 1.2;

export const provingGround: TrackDefinition = {
  id: 'proving-ground',
  name: 'Proving Ground',
  theme: 'workbench',
  controlPoints: CONTROL_POINTS.map(([x, z]) => ({ x: x * SCALE, z: z * SCALE })),
  sampleCount: 960,
  width: 4.8,
  laneOffsets: [1.2, -1.2],
};
