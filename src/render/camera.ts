// The three cameras: Follow (behind and above the player, looking ahead),
// Chase (low and close) and Table (the whole track from above, fitted to the
// window). Position and heading are eased so the view never jerks.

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
/** Table view: share of the track's depth that must fit vertically (the view is tilted). */
const TABLE_DEPTH_FIT = 0.8;
/** Table view: extra distance beyond the exact fit. */
const TABLE_ZOOM_OUT = 1.05;
/** Table view: camera height and z offset as shares of the fitted distance. */
const TABLE_HEIGHT_SHARE = 0.82;
const TABLE_BACK_SHARE = 0.57;
/** Table view: the look-at point is moved this far toward +z from the track center, units. */
const TABLE_LOOK_OFFSET_Z = 2;
const TABLE_POSITION_RATE = 4;
const TABLE_HEADING_RATE = 2.5;

export interface CameraRig {
  readonly name: CameraName;
  /** Switches to the next camera and returns its name. */
  cycle(): CameraName;
  /** Jumps straight to the target on the next update instead of easing. */
  snap(): void;
  update(dt: number, player: CarState): void;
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

  function aimAtTable(): void {
    const centerX = (bounds.min.x + bounds.max.x) / 2;
    const centerZ = (bounds.min.z + bounds.max.z) / 2;
    const width = bounds.max.x - bounds.min.x + TABLE_MARGIN;
    const depth = bounds.max.z - bounds.min.z + TABLE_MARGIN;
    const halfVertical = THREE.MathUtils.degToRad(camera.fov) / 2;
    const halfHorizontal = Math.atan(Math.tan(halfVertical) * camera.aspect);
    const distance =
      Math.max(
        width / 2 / Math.tan(halfHorizontal),
        (depth * TABLE_DEPTH_FIT) / Math.tan(halfVertical),
      ) * TABLE_ZOOM_OUT;
    targetPosition.set(
      centerX,
      distance * TABLE_HEIGHT_SHARE,
      centerZ + distance * TABLE_BACK_SHARE,
    );
    targetLookAt.set(centerX, 0, centerZ + TABLE_LOOK_OFFSET_Z);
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
    update(dt, player) {
      const name = CAMERA_NAMES[mode];
      const settings = name === 'Chase cam' ? CHASE : FOLLOW;
      const headingRate = name === 'Table view' ? TABLE_HEADING_RATE : settings.headingRate;
      const positionRate = name === 'Table view' ? TABLE_POSITION_RATE : settings.positionRate;
      heading += wrapAngle(player.heading - heading) * Math.min(1, dt * headingRate);

      if (name === 'Table view') aimAtTable();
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
