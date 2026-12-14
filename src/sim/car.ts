// The state of one slot car. The physics updates it every step; the renderer
// and HUD only read it.

import type { CarDefinition } from './carStats';
import { vec3, type Vec3 } from './vec';

/** A car's role: the player, the race rival, or a replayed ghost lap. */
export type CarId = 'player' | 'rival' | 'ghost';

/** 'slotted': running in its slot. 'tumbling': deslotted and flying or rolling until the marshal puts it back. */
export type CarMode = 'slotted' | 'tumbling';

export interface CarState {
  readonly id: CarId;
  /** Which car this is (model, stats and the physics they give). */
  readonly definition: CarDefinition;
  /** Index of the lane (slot) this car runs in for the whole race. */
  readonly laneIndex: number;
  mode: CarMode;

  // ---- along the slot ----
  /** Distance along the lane from the start line, within the current lap, units. */
  distance: number;
  /** Speed along the slot, units/s. */
  speed: number;
  /** Throttle amount after the ramp, 0 to 1. */
  throttle: number;
  /** Lateral load ÷ grip. Above 1 the car is sliding. */
  cornerLoad: number;
  /** Accumulated slide; above the car's slip limit it deslots. */
  slip: number;
  /** Visual tail-out angle around the front guide pin, radians. */
  tailYaw: number;
  /** Remaining respawn drop-in, 1 just after the marshal drops the car, easing to 0. */
  dropIn: number;
  /** Lane heading at the car's last slotted position, radians. */
  heading: number;
  /** Total distance driven in the slot, units. The renderer turns wheels from it. */
  odometer: number;
  /** Completed laps. */
  laps: number;

  // ---- in the world (always valid, slotted or tumbling) ----
  /** Position of the car's origin (its front guide pin), units. */
  readonly position: Vec3;
  /** Orientation as Euler angles in x, y, z order (as three.js uses), radians. */
  readonly rotation: Vec3;

  // ---- while tumbling ----
  /** Seconds since the deslot. */
  tumbleTime: number;
  /** Where along the lane the car will be put back, units. */
  respawnDistance: number;
  /** Velocity while tumbling, units/s. */
  readonly velocity: Vec3;
  /** Spin rates while tumbling, rad/s per Euler axis. */
  readonly spin: Vec3;
}

export function createCar(id: CarId, definition: CarDefinition, laneIndex: number): CarState {
  return {
    id,
    definition,
    laneIndex,
    mode: 'slotted',
    distance: 0,
    speed: 0,
    throttle: 0,
    cornerLoad: 0,
    slip: 0,
    tailYaw: 0,
    dropIn: 0,
    heading: 0,
    odometer: 0,
    laps: 0,
    position: vec3(),
    rotation: vec3(),
    tumbleTime: 0,
    respawnDistance: 0,
    velocity: vec3(),
    spin: vec3(),
  };
}

/** A deep copy of a car's state, for recording where a ghost lap starts. */
export function cloneCar(car: CarState, id: CarId = car.id): CarState {
  return {
    ...car,
    id,
    position: { ...car.position },
    rotation: { ...car.rotation },
    velocity: { ...car.velocity },
    spin: { ...car.spin },
  };
}
