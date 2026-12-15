// The three cameras: Follow (behind and above the player, looking ahead),
// Chase (low and close) and Table (from above at an angle, like standing at
// the table: it drifts toward the car and widens just enough to keep every
// car it is given in view, up to the whole track). Position and heading are
// eased so the view never jerks.

import * as THREE from 'three';
import type { CarState } from '../sim/car';
import { sampleLane } from '../sim/lane';
import { wrapAngle } from '../sim/math';
import type { Track } from '../sim/track';

export const CAMERA_NAMES = ['Follow cam', 'Chase cam', 'Table view'] as const;
export type CameraName = (typeof CAMERA_NAMES)[number];

interface FollowSettings {
  /** Distance behind the car, units. */
  back: number;
  /** Height above the road under the car, units. */
  height: number;
  /** Point looked at, this far ahead of the car, units. */
  lookAhead: number;
  /** Position easing rate, 1/s. */
  positionRate: number;
  /** Heading easing rate, 1/s. */
  headingRate: number;
}

const FOLLOW: FollowSettings = {
  back: 13,
  height: 11,
  lookAhead: 7,
  positionRate: 4,
  headingRate: 2.5,
};
const CHASE: FollowSettings = {
  back: 6.5,
  height: 3.2,
  lookAhead: 5,
  positionRate: 8,
  headingRate: 5,
};
/** Height of the look-at point for Follow and Chase, units. */
const LOOK_HEIGHT = 0.5;

/** Table view: margin added around the track's bounds, units. */
const TABLE_MARGIN = 12;
/** Table view: extra distance beyond the exact fit. */
const TABLE_ZOOM_OUT = 1.05;
/** Table view: camera elevation above the ground, seen from the framed center, radians. */
const TABLE_ELEVATION = THREE.MathUtils.degToRad(48);
/** Table view: the framed center sits this share of the way from the track's center to the cars. */
const TABLE_FOLLOW_SHARE = 0.65;
/** Table view: never frames less than this much ground across, units. */
const TABLE_MIN_SPAN = 64;
/** Table view: ground kept in view around each car, units. */
const TABLE_CAR_MARGIN = 14;
/** Table view: extra ground kept on the near (bottom) side, so the GO buttons never cover a car, units. */
const TABLE_NEAR_EXTRA = 8;
const TABLE_POSITION_RATE = 4;
const TABLE_HEADING_RATE = 2.5;

export interface CameraRig {
  readonly name: CameraName;
  /** Switches to the next camera and returns its name. */
  cycle(): CameraName;
  /** Jumps straight to the target on the next update instead of easing. */
  snap(): void;
  /** `others` are extra cars the table view keeps in frame (the other player). */
  update(dt: number, player: CarState, others?: readonly CarState[]): void;
}

export function createCameraRig(
  camera: THREE.PerspectiveCamera,
  track: Track,
  initialName: CameraName = CAMERA_NAMES[0],
): CameraRig {
  let mode = CAMERA_NAMES.indexOf(initialName);
  let snapNext = true;
  let heading = 0;
  const position = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  const targetPosition = new THREE.Vector3();
  const targetLookAt = new THREE.Vector3();

  const bounds = new THREE.Box3().setFromPoints(
    track.centerline.map((p) => new THREE.Vector3(p.x, 0, p.z)),
  );

  /** Frames the cars from an angle, drifting toward them from the track's center. */
  function aimAtTable(cars: readonly CarState[]): void {
    const trackCenterX = (bounds.min.x + bounds.max.x) / 2;
    const trackCenterZ = (bounds.min.z + bounds.max.z) / 2;
    // The ground each car needs around it; the near (+z, bottom of the screen) side gets extra.
    const minX = Math.min(...cars.map((car) => car.position.x)) - TABLE_CAR_MARGIN;
    const maxX = Math.max(...cars.map((car) => car.position.x)) + TABLE_CAR_MARGIN;
    const minZ = Math.min(...cars.map((car) => car.position.z)) - TABLE_CAR_MARGIN;
    const maxZ =
      Math.max(...cars.map((car) => car.position.z)) + TABLE_CAR_MARGIN + TABLE_NEAR_EXTRA;
    const centerX = THREE.MathUtils.lerp(trackCenterX, (minX + maxX) / 2, TABLE_FOLLOW_SHARE);
    const centerZ = THREE.MathUtils.lerp(trackCenterZ, (minZ + maxZ) / 2, TABLE_FOLLOW_SHARE);
    // Wide and deep enough around that center to hold all of it, but no more than the whole track.
    const width = THREE.MathUtils.clamp(
      2 * Math.max(centerX - minX, maxX - centerX),
      TABLE_MIN_SPAN,
      bounds.max.x - bounds.min.x + TABLE_MARGIN,
    );
    const depth = THREE.MathUtils.clamp(
      2 * Math.max(centerZ - minZ, maxZ - centerZ),
      TABLE_MIN_SPAN,
      bounds.max.z - bounds.min.z + TABLE_MARGIN,
    );
    const halfVertical = THREE.MathUtils.degToRad(camera.fov) / 2;
    const halfHorizontal = Math.atan(Math.tan(halfVertical) * camera.aspect);
    const distance =
      Math.max(
        width / 2 / Math.tan(halfHorizontal),
        // Tilted, the ground's depth looks shorter by sin(elevation).
        (depth * Math.sin(TABLE_ELEVATION)) / 2 / Math.tan(halfVertical),
      ) * TABLE_ZOOM_OUT;
    targetPosition.set(
      centerX,
      distance * Math.sin(TABLE_ELEVATION),
      centerZ + distance * Math.cos(TABLE_ELEVATION),
    );
    targetLookAt.set(centerX, 0, centerZ);
  }

  /** Height of the road under the car (also while it tumbles), so the view rides over the bridge. */
  function roadHeight(player: CarState): number {
    const lane = track.lanes[player.laneIndex];
    if (!lane) return 0;
    const distance = player.mode === 'tumbling' ? player.respawnDistance : player.distance;
    return sampleLane(lane, distance).elevation;
  }

  function aimBehind(settings: FollowSettings, x: number, z: number, ground: number): void {
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);
    targetPosition.set(x - sin * settings.back, ground + settings.height, z - cos * settings.back);
    targetLookAt.set(
      x + sin * settings.lookAhead,
      ground + LOOK_HEIGHT,
      z + cos * settings.lookAhead,
    );
  }

  return {
    get name() {
      return CAMERA_NAMES[mode];
    },
    cycle() {
      mode = (mode + 1) % CAMERA_NAMES.length;
      snapNext = true;
      return CAMERA_NAMES[mode];
    },
    snap() {
      snapNext = true;
    },
    update(dt, player, others = []) {
      const name = CAMERA_NAMES[mode];
      const settings = name === 'Chase cam' ? CHASE : FOLLOW;
      const headingRate = name === 'Table view' ? TABLE_HEADING_RATE : settings.headingRate;
      const positionRate = name === 'Table view' ? TABLE_POSITION_RATE : settings.positionRate;
      heading += wrapAngle(player.heading - heading) * Math.min(1, dt * headingRate);

      if (name === 'Table view') aimAtTable([player, ...others]);
      else aimBehind(settings, player.position.x, player.position.z, roadHeight(player));

      const blend = snapNext ? 1 : 1 - Math.exp(-dt * positionRate);
      position.lerp(targetPosition, blend);
      lookAt.lerp(targetLookAt, blend);
      snapNext = false;
      camera.position.copy(position);
      camera.lookAt(lookAt);
    },
  };
}
