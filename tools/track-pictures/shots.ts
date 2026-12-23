// Where each track's menu picture is taken from.

export interface Shot {
  /** How far round the lap the cars are, 0 to 1. */
  lapShare: number;
  /** Compass direction from the cars to the camera, degrees. */
  angle: number;
  /** Camera distance from the cars along the ground and its height above them, units. */
  distance: number;
  height: number;
  /** Vertical field of view, degrees. */
  fov: number;
  /** The camera looks this far right of and above the cars, units. */
  aim: readonly [right: number, up: number];
}

export const SHOTS: Readonly<Record<string, Shot>> = {
  // Climbing onto the bridge.
  'pinewood-park': { lapShare: 0.1, angle: 100, distance: 11, height: 5, fov: 52, aim: [0, 2] },
  // The hairpin under the summit.
  'summit-hill-climb': {
    lapShare: 0.44,
    angle: 110,
    distance: 12,
    height: 5.5,
    fov: 52,
    aim: [0, 2.2],
  },
  // The bends by the harbor.
  'harbor-street-circuit': {
    lapShare: 0.61,
    angle: 150,
    distance: 12,
    height: 5.5,
    fov: 52,
    aim: [0, 1.8],
  },
  // Out of the rock tunnel.
  'desert-canyon-run': {
    lapShare: 0.4,
    angle: -10,
    distance: 12.5,
    height: 5,
    fov: 52,
    aim: [1.6, 2.2],
  },
  // Over the ramp of books.
  'the-living-room': {
    lapShare: 0.61,
    angle: 110,
    distance: 14,
    height: 6,
    fov: 52,
    aim: [0, 2.2],
  },
  // Out from under the bridge by the carousel.
  'theme-park': { lapShare: 0.775, angle: 110, distance: 12, height: 5, fov: 54, aim: [0, 2.6] },
};
