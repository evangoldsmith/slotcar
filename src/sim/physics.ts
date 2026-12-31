// Car physics for one fixed step: throttle ramp, acceleration along the slot
// (with gravity on slopes), cornering load and slip (with less grip over
// crests and more in dips), lift-off on sharp crests, the deslot launch, the
// tumble onto the ground (and off a street circuit's barriers) and the respawn.
// The car follows its slot exactly; the only control is the throttle.

import { bounceOffBarrier, type BarrierLine } from './barriers';
import type { CarState } from './car';
import type { CarModelId, CarPhysics } from './carStats';
import { driving } from './driving';
import { FLAT_FLOOR, type Floor } from './floor';
import { laneSlopeAngle, sampleLane, type Lane, type LaneSample } from './lane';
import { clamp } from './math';
import type { Rng } from './rng';
import { setVec3, type Vec3 } from './vec';
import {
  BOUNCE_HORIZONTAL_KEEP,
  BOUNCE_SPIN_KEEP,
  BOUNCE_VERTICAL_RESTITUTION,
  CAR_SCALE,
  CREST_LAUNCH_UP_SHARE,
  DESLOT_FORWARD_SHARE,
  DESLOT_OUTWARD_SHARE,
  DESLOT_SPIN_X_MAX,
  DESLOT_SPIN_Y_MIN,
  DESLOT_SPIN_Y_RANGE,
  DESLOT_SPIN_Z_MAX,
  DESLOT_UP_PER_SPEED,
  DESLOT_UP_SPEED,
  GRAVITY,
  MAX_DIP_GRIP,
  RESPAWN_DELAY,
  TUMBLE_BODY,
  TUMBLE_BODY_FRONT,
  TUMBLE_BODY_REAR,
  TUMBLE_CONTACT_GAP,
  TUMBLE_GROUND_FRICTION,
  TUMBLE_GROUND_SPIN_DRAG,
  TUMBLE_IMPACT_SPEED,
  TUMBLE_SETTLE_DAMPING,
  TUMBLE_SETTLE_STIFFNESS,
  TUMBLE_MAX_TILT,
  RESPAWN_DROP_HEIGHT,
  RESPAWN_DROP_RATE,
  RIDE_HEIGHT,
  TAIL_OUT_LOAD_RANGE,
  TAIL_OUT_START_LOAD,
  TUMBLE_GRAVITY,
} from './tuning';

/** What happened to a car during one step, in the order it happened. */
export type PhysicsEvent = 'lap' | 'deslot' | 'respawn';

/** Moves the throttle toward fully on or fully off at the ramp rates. */
export function rampThrottle(throttle: number, held: boolean, dt: number): number {
  return held
    ? Math.min(1, throttle + driving.throttleRiseRate * dt)
    : Math.max(0, throttle - driving.throttleFallRate * dt);
}

/**
 * Acceleration along the slot: motor drive fading toward top speed, blended
 * with lift-off braking, plus gravity along the slope (rise over run, positive
 * uphill) and the speed a slide scrubs off, units/s².
 */
export function longitudinalAcceleration(
  speed: number,
  throttle: number,
  physics: CarPhysics,
  slope = 0,
  slip = 0,
): number {
  const drive = physics.launchAcceleration * throttle * (1 - speed / physics.topSpeed);
  const braking =
    (1 - throttle) * (driving.liftOffBraking + driving.liftOffBrakingPerSpeed * speed);
  return drive - braking - GRAVITY * slope - driving.slideDrag * slip;
}

/**
 * How much of the car's weight presses it into the slot at this speed and
 * vertical curvature: under 1 over a crest, over 1 in a dip, 0 or less when
 * the crest throws it off the road.
 */
export function crestFactor(speed: number, verticalCurvature: number): number {
  return 1 + (speed * speed * verticalCurvature) / GRAVITY;
}

/** Grip over crests and dips: the car's grip times its crest factor, between 0 and MAX_DIP_GRIP times grip. */
export function effectiveGrip(grip: number, speed: number, verticalCurvature: number): number {
  return grip * clamp(crestFactor(speed, verticalCurvature), 0, MAX_DIP_GRIP);
}

/** Lateral acceleration ÷ grip. Below 1 the car holds; above 1 it slides (no grip at all slides any corner). */
export function cornerLoad(speed: number, curvature: number, grip: number): number {
  const lateral = speed * speed * Math.abs(curvature);
  if (grip <= 0) return lateral > 0 ? Infinity : 0;
  return lateral / grip;
}

/** Slip builds while the load is over the limit (levelling out if slides settle) and heals once it is back under. */
export function updateSlip(slip: number, load: number, dt: number): number {
  return load > 1
    ? slip + ((load - 1) * driving.slipGrowthRate - driving.slipSettleRate * slip) * dt
    : Math.max(0, slip - dt * driving.slipHealRate);
}

/** Slip a slide levels out at under a constant load; Infinity if slides never settle. */
export function settledSlip(load: number): number {
  return load <= 1 ? 0 : ((load - 1) * driving.slipGrowthRate) / driving.slipSettleRate;
}

/** Highest load a car can hold for good: the one whose slide levels out right at its slip limit. 1 if slides never settle. */
export function steadyLoadLimit(physics: CarPhysics): number {
  return 1 + (physics.slipLimit * driving.slipSettleRate) / driving.slipGrowthRate;
}

/** Highest speed at which a corner of this curvature stays at or under the grip limit, units/s. */
export function cornerSafeSpeed(curvature: number, grip: number): number {
  return Math.sqrt(grip / Math.abs(curvature));
}

/**
 * Tail-out angle the car eases toward: some from load past 60%, more from
 * slip, turned with the corner and scaled by the car's handling.
 */
function targetTailYaw(car: CarState, curvature: number): number {
  const fromLoad =
    clamp((car.cornerLoad - TAIL_OUT_START_LOAD) / TAIL_OUT_LOAD_RANGE, 0, 1) *
    driving.tailOutMaxFromLoad;
  return (
    Math.sign(curvature) *
    (fromLoad + car.slip * driving.tailOutPerSlip) *
    car.definition.physics.tailOutScale
  );
}

/**
 * Puts a slotted car at a point on its lane, at the road's height and pitched
 * with its slope (`pitch`, radians, positive uphill), easing the tail angle and
 * the respawn drop-in.
 */
export function placeInSlot(car: CarState, here: LaneSample, dt: number, pitch = 0): void {
  car.tailYaw +=
    (targetTailYaw(car, here.curvature) - car.tailYaw) * Math.min(1, dt * driving.tailOutEaseRate);
  car.dropIn = Math.max(0, car.dropIn - dt * RESPAWN_DROP_RATE);
  car.heading = here.heading;
  setVec3(
    car.position,
    here.x,
    here.elevation + RIDE_HEIGHT + car.dropIn * car.dropIn * RESPAWN_DROP_HEIGHT,
    here.z,
  );
  // Nose up is a negative turn about x (the car faces +z); "+ 0" keeps a flat road at +0, not -0.
  setVec3(car.rotation, -pitch + 0, here.heading + car.tailYaw, 0);
}

/**
 * Throws the car out of its slot: along its heading, outward from the corner
 * and up, with a random spin. Off a crest (`overCrest`) it flies mostly
 * forward and up instead of outward.
 */
export function deslot(car: CarState, here: LaneSample, rng: Rng, overCrest = false): void {
  car.mode = 'tumbling';
  car.tumbleTime = 0;
  car.respawnDistance = car.distance;

  const turn = Math.sign(here.curvature) || 1;
  const heading = car.heading;
  const outward = heading - (turn * Math.PI) / 2;
  const v = car.speed;
  const outwardShare = overCrest ? 0 : DESLOT_OUTWARD_SHARE;
  const upPerSpeed = overCrest ? CREST_LAUNCH_UP_SHARE : DESLOT_UP_PER_SPEED;
  // Going up or down a hill, the car leaves along the road's slope.
  const climb = v * DESLOT_FORWARD_SHARE * here.slope;
  setVec3(
    car.velocity,
    Math.sin(heading) * v * DESLOT_FORWARD_SHARE + Math.sin(outward) * v * outwardShare,
    DESLOT_UP_SPEED + v * upPerSpeed + climb,
    Math.cos(heading) * v * DESLOT_FORWARD_SHARE + Math.cos(outward) * v * outwardShare,
  );
  const spinX = (rng() - 0.5) * 2 * DESLOT_SPIN_X_MAX;
  const spinY = turn * (DESLOT_SPIN_Y_MIN + rng() * DESLOT_SPIN_Y_RANGE);
  const spinZ = (rng() - 0.5) * 2 * DESLOT_SPIN_Z_MAX;
  setVec3(car.spin, spinX, spinY, spinZ);

  car.speed = 0;
  car.throttle = 0;
  car.slip = 0;
  car.cornerLoad = 0;
}

/** A car's body box in its own frame (x across, y up, z forward from the guide pin). */
interface BodyBox {
  readonly halfWidth: number;
  readonly corners: readonly BodyPoint[];
  readonly middle: BodyPoint;
}
type BodyPoint = readonly [number, number, number];

function bodyBox(model: CarModelId): BodyBox {
  const halfWidth = TUMBLE_BODY[model].halfWidth * CAR_SCALE;
  const height = TUMBLE_BODY[model].height * CAR_SCALE;
  return {
    halfWidth,
    corners: [-halfWidth, halfWidth].flatMap((x) =>
      [0, height].flatMap((y) =>
        [TUMBLE_BODY_FRONT, TUMBLE_BODY_REAR].map((z): BodyPoint => [x, y, z]),
      ),
    ),
    middle: [0, height / 2, (TUMBLE_BODY_FRONT + TUMBLE_BODY_REAR) / 2],
  };
}
const BODY_BOXES = Object.fromEntries(
  (Object.keys(TUMBLE_BODY) as CarModelId[]).map((model) => [model, bodyBox(model)]),
) as Record<CarModelId, BodyBox>;

/** Where a point of the car's own frame is in the world. The renderer turns models in the same order: z, then x, then y. */
function bodyPoint(car: CarState, [x, y, z]: BodyPoint): Vec3 {
  const { position, rotation } = car;
  const cosX = Math.cos(rotation.x);
  const sinX = Math.sin(rotation.x);
  const cosY = Math.cos(rotation.y);
  const sinY = Math.sin(rotation.y);
  const cosZ = Math.cos(rotation.z);
  const sinZ = Math.sin(rotation.z);
  const rolledX = x * cosZ - y * sinZ;
  const rolledY = x * sinZ + y * cosZ;
  const forward = rolledY * sinX + z * cosX;
  return {
    x: position.x + rolledX * cosY + forward * sinY,
    y: position.y + rolledY * cosX - z * sinX,
    z: position.z - rolledX * sinY + forward * cosY,
  };
}

/** Smallest gap between the body and the floor under each of its corners, units: negative when one is through it. */
export function floorGap(car: CarState, floor: Floor): number {
  // A bridge counts as under the car while the middle of its body is above it.
  const body = BODY_BOXES[car.definition.model];
  const above = bodyPoint(car, body.middle).y;
  let gap = Infinity;
  for (const corner of body.corners) {
    const { x, y, z } = bodyPoint(car, corner);
    gap = Math.min(gap, y - floor(x, z, above));
  }
  return gap;
}

/** The turns about x and z that lay a car flat on the floor where it is, radians. */
function floorTilt(car: CarState, floor: Floor): { pitch: number; roll: number } {
  const { halfWidth, middle } = BODY_BOXES[car.definition.model];
  const { x, y, z } = bodyPoint(car, middle);
  const sin = Math.sin(car.rotation.y);
  const cos = Math.cos(car.rotation.y);
  const halfLength = (TUMBLE_BODY_FRONT - TUMBLE_BODY_REAR) / 2;
  const rise = (dx: number, dz: number, half: number) =>
    clamp(
      Math.atan2(floor(x + dx, z + dz, y) - floor(x - dx, z - dz, y), 2 * half),
      -TUMBLE_MAX_TILT,
      TUMBLE_MAX_TILT,
    );
  return {
    // Nose up is a negative turn about x.
    pitch: -rise(sin * halfLength, cos * halfLength, halfLength),
    roll: rise(cos * halfWidth, -sin * halfWidth, halfWidth),
  };
}

/** The nearest multiple of `step` to `angle`. */
function nearestMultiple(angle: number, step: number): number {
  return Math.round(angle / step) * step;
}

/**
 * While the body touches the floor: it slides and slows by friction, its spin
 * fades, and it rocks onto its nearest flat side (wheels, either side or
 * roof), lying along the slope, instead of resting on a corner.
 */
function slideOnFloor(car: CarState, floor: Floor, dt: number): void {
  const { velocity, rotation, spin } = car;
  const speed = Math.hypot(velocity.x, velocity.z);
  if (speed > 0) {
    const slower = Math.max(0, speed - TUMBLE_GROUND_FRICTION * dt) / speed;
    velocity.x *= slower;
    velocity.z *= slower;
  }
  const drag = Math.exp(-TUMBLE_GROUND_SPIN_DRAG * dt);
  spin.y *= drag;
  // Roll settles on a multiple of 90° (wheels, side, roof); pitch on a multiple of 180°;
  // both from the floor's slope. Pitched over backwards, the car's roll runs the other way.
  const tilt = floorTilt(car, floor);
  const roll = Math.cos(rotation.x) < 0 ? -tilt.roll : tilt.roll;
  const rollError = nearestMultiple(rotation.z - roll, Math.PI / 2) + roll - rotation.z;
  const pitchError = nearestMultiple(rotation.x - tilt.pitch, Math.PI) + tilt.pitch - rotation.x;
  spin.z =
    (spin.z + (rollError * TUMBLE_SETTLE_STIFFNESS - spin.z * TUMBLE_SETTLE_DAMPING) * dt) * drag;
  spin.x =
    (spin.x + (pitchError * TUMBLE_SETTLE_STIFFNESS - spin.x * TUMBLE_SETTLE_DAMPING) * dt) * drag;
}

/**
 * One step of flying and bouncing: the body box bounces off the ground or
 * the road (and the barriers, if the track has them) instead of passing
 * through, then slides, spins down and tips onto a flat side. Returns true
 * when the marshal puts the car back in its slot.
 */
export function stepTumble(
  car: CarState,
  lane: Lane,
  dt: number,
  floor: Floor = FLAT_FLOOR,
  barrier: BarrierLine | null = null,
): boolean {
  const { position, velocity, rotation, spin } = car;
  car.tumbleTime += dt;
  velocity.y -= TUMBLE_GRAVITY * dt;
  position.x += velocity.x * dt;
  position.y += velocity.y * dt;
  position.z += velocity.z * dt;
  rotation.x += spin.x * dt;
  rotation.y += spin.y * dt;
  rotation.z += spin.z * dt;
  if (barrier) bounceOffBarrier(car, lane, barrier);

  const gap = floorGap(car, floor);
  if (gap < 0) {
    // Lift the car so its deepest corner rests on the floor.
    position.y -= gap;
    if (velocity.y < -TUMBLE_IMPACT_SPEED) {
      // A real landing: bounce, and lose some speed and spin.
      velocity.y *= -BOUNCE_VERTICAL_RESTITUTION;
      velocity.x *= BOUNCE_HORIZONTAL_KEEP;
      velocity.z *= BOUNCE_HORIZONTAL_KEEP;
      spin.x *= BOUNCE_SPIN_KEEP;
      spin.y *= BOUNCE_SPIN_KEEP;
      spin.z *= BOUNCE_SPIN_KEEP;
    } else if (velocity.y < 0) {
      velocity.y = 0;
    }
  }
  if (gap < TUMBLE_CONTACT_GAP) slideOnFloor(car, floor, dt);

  if (car.tumbleTime > RESPAWN_DELAY) {
    car.mode = 'slotted';
    car.distance = car.respawnDistance;
    car.dropIn = 1;
    setVec3(car.rotation, 0, 0, 0);
    return true;
  }
  return false;
}

/**
 * Advances one car by one step and returns what happened.
 * Before the race starts, slotted cars sit still on the grid.
 */
export function stepCar(
  car: CarState,
  lane: Lane,
  throttleHeld: boolean,
  dt: number,
  raceStarted: boolean,
  rng: Rng,
  floor: Floor = FLAT_FLOOR,
  barrier: BarrierLine | null = null,
): PhysicsEvent[] {
  if (car.mode === 'tumbling') {
    return stepTumble(car, lane, dt, floor, barrier) ? ['respawn'] : [];
  }

  if (!raceStarted) {
    placeInSlot(car, sampleLane(lane, car.distance), dt, laneSlopeAngle(lane, car.distance));
    return [];
  }

  const events: PhysicsEvent[] = [];
  car.throttle = rampThrottle(car.throttle, throttleHeld, dt);
  const { physics } = car.definition;
  const slope = sampleLane(lane, car.distance).slope;
  car.speed = Math.max(
    0,
    car.speed + longitudinalAcceleration(car.speed, car.throttle, physics, slope, car.slip) * dt,
  );
  car.distance += car.speed * dt;
  car.odometer += car.speed * dt;
  if (car.distance >= lane.length) {
    car.distance -= lane.length;
    car.laps++;
    events.push('lap');
  }

  const here = sampleLane(lane, car.distance);
  // Too fast over a crest, the car leaves the slot even on a straight. It
  // has no grip there, so its load and slip are skipped: they would be
  // infinite and turn the tail (and the car's heading) into NaN.
  const overCrest = crestFactor(car.speed, here.verticalCurvature) <= 0;
  if (!overCrest) {
    const grip = effectiveGrip(physics.grip, car.speed, here.verticalCurvature);
    car.cornerLoad = cornerLoad(car.speed, here.curvature, grip);
    car.slip = updateSlip(car.slip, car.cornerLoad, dt);
  }
  placeInSlot(car, here, dt, laneSlopeAngle(lane, car.distance));

  if (overCrest || car.slip > physics.slipLimit) {
    deslot(car, here, rng, overCrest);
    events.push('deslot');
  }
  return events;
}
