// The three cameras: Follow (behind and above the player, looking ahead),
// Chase (low and close) and Table (from above at an angle, like standing at
// the table: it drifts toward the car and widens just enough to keep every
// car it is given in view, up to the whole track). Follow and Chase pitch
// with the road: they sit at the road's height behind the car and look at its
// height ahead, never sink into a hillside and drop under a tunnel's roof;
// Chase also ducks under a bridge.
// Position and heading are eased so the view never jerks.

import * as THREE from 'three';
import type { CarState } from '../sim/car';
import { sampleLane } from '../sim/lane';
import { wrapAngle } from '../sim/math';
import type { Track } from '../sim/track';
import { BRIDGE_DECK_DEPTH } from '../sim/trackChecks';
import { ROAD_BORDER } from '../sim/tuning';
import { inTunnelAt } from '../sim/tunnel';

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
  back: 5.35,
  height: 4.15,
  lookAhead: 3.15,
  positionRate: 4,
  headingRate: 2.5,
};
const CHASE: FollowSettings = {
  back: 3.25,
  height: 1.6,
  lookAhead: 2.5,
  positionRate: 8,
  headingRate: 5,
};
/** Height of the look-at point for Follow and Chase, units. */
const LOOK_HEIGHT = 0.25;
/** Follow and Chase keep at least this far above the ground under them, units. */
const GROUND_CLEARANCE = 0.75;
/** In a tunnel, Follow and Chase stay this far below the roof, units. */
const TUNNEL_CEILING_GAP = 0.45;
/** They drop this far before the tunnel's mouth and stay low this far past it, to clear the lintels, units. */
const TUNNEL_LEAD = 2;
/** Under a bridge, a camera lower than the deck stays this far below its underside, units. */
const BRIDGE_CEILING_GAP = 0.3;
/** ...from this far before the deck's edge, so it has eased down in time, units. */
const BRIDGE_LEAD = 3;
/** Spacing of the lane checks for a tunnel between the camera and the car's look-ahead, units. */
const TUNNEL_CHECK_STEP = 1;

/** Table view: margin added around the track's bounds, units. */
const TABLE_MARGIN = 12;
/** Table view: extra distance beyond the exact fit. */
const TABLE_ZOOM_OUT = 1.25;
/** Table view: camera elevation above the ground, seen from the framed center, radians. */
const TABLE_ELEVATION = THREE.MathUtils.degToRad(48);
/** Table view: the framed center sits this share of the way from the track's center to the cars. */
const TABLE_FOLLOW_SHARE = 0.9125;
/** Table view: never frames less than this much ground across, units. */
const TABLE_MIN_SPAN = 32;
/** Table view: ground kept in view around each car, units. */
const TABLE_CAR_MARGIN = 7;
/** Table view: extra ground kept on the near (bottom) side, so the GO buttons never cover a car, units. */
const TABLE_NEAR_EXTRA = 4;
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
    track.centerline.map((p, i) => new THREE.Vector3(p.x, track.elevation[i], p.z)),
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
    // Aim at the height between the track's middle and the cars, for a track on a hill.
    const trackCenterY = (bounds.min.y + bounds.max.y) / 2;
    const carsY = cars.reduce((sum, car) => sum + car.position.y, 0) / cars.length;
    const centerY = THREE.MathUtils.lerp(trackCenterY, carsY, TABLE_FOLLOW_SHARE);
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
      centerY + distance * Math.sin(TABLE_ELEVATION),
      centerZ + distance * Math.cos(TABLE_ELEVATION),
    );
    targetLookAt.set(centerX, centerY, centerZ);
  }

  /**
   * Height of the road this far along the player's lane from the car (also
   * while it tumbles, from where it will respawn), so the view rides over
   * the bridge and pitches with hills.
   */
  function roadHeight(player: CarState, along: number): number {
    const lane = track.lanes[player.laneIndex];
    if (!lane) return 0;
    const distance = player.mode === 'tumbling' ? player.respawnDistance : player.distance;
    return sampleLane(lane, distance + along).elevation;
  }

  const tunnelHeight =
    track.definition.kind === 'path' ? (track.definition.data.tunnel?.wallHeight ?? null) : null;

  /** True if the road from the camera to the look-ahead point runs through the tunnel. */
  function nearTunnel(settings: FollowSettings, player: CarState): boolean {
    const lane = track.lanes[player.laneIndex];
    if (!lane || tunnelHeight === null) return false;
    const distance = player.mode === 'tumbling' ? player.respawnDistance : player.distance;
    const from = -settings.back - TUNNEL_LEAD;
    const to = settings.lookAhead + TUNNEL_LEAD;
    for (let along = from; along <= to; along += TUNNEL_CHECK_STEP) {
      if (inTunnelAt(track, lane, distance + along)) return true;
    }
    return false;
  }

  /** Underside of the bridge deck over the camera, units; Infinity where there is none. */
  function bridgeCeiling(x: number, z: number, road: number): number {
    if (!track.crossing) return Infinity;
    const { upper } = track.crossing;
    const underside = track.elevation[upper] - BRIDGE_DECK_DEPTH;
    const { x: deckX, z: deckZ } = track.centerline[upper];
    const near = track.definition.width / 2 + ROAD_BORDER + BRIDGE_LEAD;
    // On the deck's own road, or away from the crossing.
    if (road > underside || Math.hypot(x - deckX, z - deckZ) > near) return Infinity;
    return underside;
  }

  function aimBehind(settings: FollowSettings, player: CarState): void {
    const { x, z } = player.position;
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);
    const cameraX = x - sin * settings.back;
    const cameraZ = z - cos * settings.back;
    const behind = roadHeight(player, -settings.back);
    const ahead = roadHeight(player, settings.lookAhead);
    const floor = track.terrain.height(cameraX, cameraZ) + GROUND_CLEARANCE;
    let height = Math.max(behind + settings.height, floor);
    // Under a roof the camera drops inside the tunnel instead of watching its roof.
    if (tunnelHeight !== null && nearTunnel(settings, player)) {
      height = Math.min(height, behind + tunnelHeight - TUNNEL_CEILING_GAP);
    }
    // A low camera ducks under a bridge; a high one passes over it.
    const ceiling = bridgeCeiling(cameraX, cameraZ, behind);
    if (behind + settings.height < ceiling + BRIDGE_DECK_DEPTH + BRIDGE_CEILING_GAP) {
      height = Math.min(height, ceiling - BRIDGE_CEILING_GAP);
    }
    targetPosition.set(cameraX, height, cameraZ);
    targetLookAt.set(
      x + sin * settings.lookAhead,
      ahead + LOOK_HEIGHT,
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
      else aimBehind(settings, player);

      const blend = snapNext ? 1 : 1 - Math.exp(-dt * positionRate);
      position.lerp(targetPosition, blend);
      lookAt.lerp(targetLookAt, blend);
      snapNext = false;
      camera.position.copy(position);
      camera.lookAt(lookAt);
    },
  };
}
