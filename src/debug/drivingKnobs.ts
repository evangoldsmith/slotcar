// What the driving physics panel can change: each slider with its plain name,
// range and the constants in sim/tuning.ts it stands for, and the text its
// Copy button gives.

import { GAME_DRIVING, type DrivingValues } from '../sim/driving';

export type DrivingKey = keyof DrivingValues;

export interface DrivingKnob {
  key: DrivingKey;
  name: string;
  /** What moving it right does. */
  hint: string;
  /** Range and step of the slider, as shares of the game's own value. */
  min: number;
  max: number;
  step: number;
  /** The constants in tuning.ts it replaces (or multiplies, for a scale). */
  constants: string;
}

export const DRIVING_KNOBS: readonly { title: string; knobs: readonly DrivingKnob[] }[] = [
  {
    title: 'Sliding',
    knobs: [
      {
        key: 'slipSettleRate',
        name: 'Slides settle',
        hint: 'Right: a slide levels out sooner and smaller. At 0% it keeps growing until you lift or fly off.',
        min: 0,
        max: 2,
        step: 0.05,
        constants: 'SLIP_SETTLE_RATE',
      },
      {
        key: 'slideDrag',
        name: 'Sliding slows the car',
        hint: 'Right: a slide scrubs off speed, so the gas can stay on through more of a turn.',
        min: 0,
        max: 5,
        step: 0.05,
        constants: 'SLIDE_DRAG',
      },
      {
        key: 'gripScale',
        name: 'Grip',
        hint: 'Right: faster through turns before sliding. Left: slides sooner.',
        min: 0.5,
        max: 1.5,
        step: 0.01,
        constants: 'GRIP_BASE and GRIP_PER_POINT',
      },
      {
        key: 'slipLimitScale',
        name: 'Slide before flying off',
        hint: 'Right: bigger slides are safe.',
        min: 0.5,
        max: 3,
        step: 0.05,
        constants: 'SLIP_LIMIT_BASE and SLIP_LIMIT_PER_POINT',
      },
      {
        key: 'slipGrowthRate',
        name: 'Slide build-up',
        hint: 'Right: too much speed turns into a slide faster.',
        min: 0.1,
        max: 2,
        step: 0.05,
        constants: 'SLIP_GROWTH_RATE',
      },
      {
        key: 'slipHealRate',
        name: 'Slide recovery',
        hint: 'Right: the car straightens up faster once it grips again.',
        min: 0.1,
        max: 3,
        step: 0.05,
        constants: 'SLIP_HEAL_RATE',
      },
    ],
  },
  {
    title: 'Gas and coasting',
    knobs: [
      {
        key: 'liftOffBraking',
        name: 'Coasting brake',
        hint: 'Right: lifting off slows the car harder. Left: it rolls on.',
        min: 0,
        max: 2,
        step: 0.05,
        constants: 'LIFT_OFF_BRAKING',
      },
      {
        key: 'liftOffBrakingPerSpeed',
        name: 'Coasting brake at speed',
        hint: 'The same, but stronger the faster the car goes.',
        min: 0,
        max: 2,
        step: 0.05,
        constants: 'LIFT_OFF_BRAKING_PER_SPEED',
      },
      {
        key: 'accelerationScale',
        name: 'Acceleration',
        hint: 'Right: harder pull on the gas.',
        min: 0.4,
        max: 1.6,
        step: 0.01,
        constants: 'LAUNCH_ACCELERATION_BASE and LAUNCH_ACCELERATION_PER_POINT',
      },
      {
        key: 'topSpeedScale',
        name: 'Top speed',
        hint: 'Right: faster on long straights.',
        min: 0.5,
        max: 1.5,
        step: 0.01,
        constants: 'TOP_SPEED_BASE and TOP_SPEED_PER_POINT',
      },
      {
        key: 'throttleRiseRate',
        name: 'Gas comes on',
        hint: 'Right: snappier. Left: the power eases in.',
        min: 0.2,
        max: 3,
        step: 0.05,
        constants: 'THROTTLE_RISE_RATE',
      },
      {
        key: 'throttleFallRate',
        name: 'Gas goes off',
        hint: 'Right: snappier. Left: the power fades out.',
        min: 0.1,
        max: 2,
        step: 0.05,
        constants: 'THROTTLE_FALL_RATE',
      },
    ],
  },
  {
    title: 'Looks only',
    knobs: [
      {
        key: 'tailOutMaxFromLoad',
        name: 'Tail swing in turns',
        hint: 'How far the tail hangs out before the car slides.',
        min: 0,
        max: 3,
        step: 0.05,
        constants: 'TAIL_OUT_MAX_FROM_LOAD',
      },
      {
        key: 'tailOutPerSlip',
        name: 'Tail swing in slides',
        hint: 'How far the tail swings as a slide builds.',
        min: 0,
        max: 3,
        step: 0.05,
        constants: 'TAIL_OUT_PER_SLIP',
      },
      {
        key: 'tailOutEaseRate',
        name: 'Tail snappiness',
        hint: 'Left: the tail swings out and back more smoothly.',
        min: 0.1,
        max: 2,
        step: 0.05,
        constants: 'TAIL_OUT_EASE_RATE',
      },
    ],
  },
];

/** Where the slider stands for a value: its share of the game's own. */
export const toSlider = (key: DrivingKey, value: number): number => value / GAME_DRIVING[key];

export const fromSlider = (key: DrivingKey, position: number): number =>
  position * GAME_DRIVING[key];

/** A slider's value in words, e.g. "110%" of the game's own. */
export const knobText = (key: DrivingKey, value: number): string =>
  `${Math.round(toSlider(key, value) * 100)}%`;

/** The changed values as lines to paste into a message or tuning.ts. */
export function drivingText(values: Partial<DrivingValues>): string {
  const lines = DRIVING_KNOBS.flatMap(({ knobs }) => knobs).flatMap(({ key, name, constants }) => {
    const value = values[key];
    if (value === undefined || value === GAME_DRIVING[key]) return [];
    const change = key.endsWith('Scale') ? '×' : '=';
    return [`${name}: ${constants} ${change} ${Number(value.toFixed(4))}`];
  });
  return ['Rail Racers driving physics', ...(lines.length > 0 ? lines : ['Same as the game'])].join(
    '\n',
  );
}
