// The engine each car sounds like. Every voice is the same synthesizer
// (see motor.ts) with different settings: cylinder count, rev range, gearing
// and the resonances of its exhaust. Which car gets which engine is decided
// by its model.

import type { CarModelId } from '../sim/carStats';

/** A fixed resonance of the exhaust: it stays put as the revs change. */
export interface ExhaustResonance {
  /** Centre frequency, Hz. */
  frequency: number;
  /** Bandwidth as a quality factor (higher is narrower). */
  q: number;
  /** Level relative to the other resonances, linear gain. */
  gain: number;
}

export interface EnginePreset {
  /** Firing pulses per four-stroke cycle. */
  cylinders: number;
  /** Engine speed at rest, revs per minute. */
  idleRpm: number;
  /** Highest engine speed; the gearbox shifts up just below it, revs per minute. */
  redlineRpm: number;
  /**
   * Car speed at the redline in each gear, units/s. Fewer entries means fewer
   * gear changes; a bigger first value holds first gear longer. Cars reach
   * about 30 to 36 units/s, so gears that top out above that are never left.
   */
  gearTopSpeeds: readonly number[];
  /** Strength of the uneven, between-firing harmonics that give burble, 0 to 1. */
  lumpiness: number;
  /** How slowly the firing harmonics fade with frequency: higher is brighter, 0 to 1. */
  brightness: number;
  /** Saturation drive: higher adds grit, unitless. */
  drive: number;
  exhaust: readonly ExhaustResonance[];
  /** Low-shelf boost below 160 Hz, dB. */
  bassBoost: number;
  /** Level of the noise burst on each firing, linear gain. */
  combustionNoise: number;
  /** Level of the intake roar at full load, linear gain. */
  intakeNoise: number;
  /** How readily the exhaust pops when lifting at high revs, 0 to 1. */
  crackle: number;
  /** Cycle-to-cycle pitch wobble, cents. */
  jitterCents: number;
  /** Tone low-pass cutoff at idle, Hz. */
  cutoffBase: number;
  /** Extra cutoff per rpm at full load, Hz per rpm. */
  cutoffPerRpm: number;
}

export type EngineName = 'v8' | 'flatSix' | 'straightSix' | 'inlineFour';

export const ENGINES: Readonly<Record<EngineName, EnginePreset>> = {
  v8: {
    cylinders: 8,
    idleRpm: 700,
    redlineRpm: 6000,
    gearTopSpeeds: [17, 30, 44],
    lumpiness: 0.65,
    brightness: 0.42,
    drive: 2.2,
    exhaust: [
      { frequency: 72, q: 1.4, gain: 1.6 },
      { frequency: 190, q: 2.0, gain: 0.9 },
      { frequency: 520, q: 2.5, gain: 0.3 },
    ],
    bassBoost: 6,
    combustionNoise: 0.2,
    intakeNoise: 0.06,
    crackle: 0.9,
    jitterCents: 22,
    cutoffBase: 480,
    cutoffPerRpm: 0.24,
  },
  flatSix: {
    cylinders: 6,
    idleRpm: 850,
    redlineRpm: 7600,
    gearTopSpeeds: [15, 26, 40],
    lumpiness: 0.4,
    brightness: 0.48,
    drive: 1.7,
    exhaust: [
      { frequency: 115, q: 1.5, gain: 1.3 },
      { frequency: 330, q: 2.2, gain: 0.8 },
      { frequency: 880, q: 3.0, gain: 0.3 },
    ],
    bassBoost: 5,
    combustionNoise: 0.14,
    intakeNoise: 0.05,
    crackle: 0.5,
    jitterCents: 16,
    cutoffBase: 550,
    cutoffPerRpm: 0.3,
  },
  straightSix: {
    cylinders: 6,
    idleRpm: 750,
    redlineRpm: 7000,
    gearTopSpeeds: [16, 28, 42],
    lumpiness: 0.5,
    brightness: 0.4,
    drive: 2.0,
    exhaust: [
      { frequency: 90, q: 1.4, gain: 1.4 },
      { frequency: 250, q: 2.0, gain: 0.8 },
      { frequency: 700, q: 2.5, gain: 0.3 },
    ],
    bassBoost: 6,
    combustionNoise: 0.16,
    intakeNoise: 0.05,
    crackle: 0.7,
    jitterCents: 18,
    cutoffBase: 500,
    cutoffPerRpm: 0.26,
  },
  inlineFour: {
    cylinders: 4,
    idleRpm: 850,
    redlineRpm: 7000,
    gearTopSpeeds: [14, 25, 38],
    lumpiness: 0.45,
    brightness: 0.4,
    drive: 1.8,
    exhaust: [
      { frequency: 100, q: 1.4, gain: 1.4 },
      { frequency: 280, q: 2.2, gain: 0.8 },
      { frequency: 760, q: 2.5, gain: 0.3 },
    ],
    bassBoost: 6,
    combustionNoise: 0.15,
    intakeNoise: 0.06,
    crackle: 0.4,
    jitterCents: 18,
    cutoffBase: 520,
    cutoffPerRpm: 0.28,
  },
};

const ENGINE_BY_MODEL: Readonly<Record<CarModelId, EngineName>> = {
  civic: 'inlineFour',
  miata: 'inlineFour',
  m3: 'straightSix',
  skyline: 'straightSix',
  '911': 'flatSix',
  f40: 'v8',
  ae86: 'inlineFour',
  mustang: 'v8',
  supra: 'straightSix',
  countach: 'v8',
  bus: 'inlineFour',
  demo: 'v8',
};

export function engineForModel(model: CarModelId): EngineName {
  return ENGINE_BY_MODEL[model];
}
