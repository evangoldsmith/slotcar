// Building blocks for the engine synthesizer: looping noise, a saturator,
// the per-firing pulse shape, and the wave for one four-stroke cycle.

import type { EnginePreset } from './engines';

/** Harmonics in the crank-cycle wave. */
const CRANK_HARMONICS = 96;
/** Length of the looping noise buffer, seconds. */
const NOISE_SECONDS = 2;
/** How fast each firing pulse decays across one firing interval, unitless. */
const PULSE_DECAY = 7;
/** Samples in each waveshaper curve. */
const CURVE_SAMPLES = 1024;

export function noiseBuffer(context: BaseAudioContext, seconds: number): AudioBuffer {
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
}

/** White noise that plays forever. */
export function loopingNoise(context: BaseAudioContext): AudioBufferSourceNode {
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(context, NOISE_SECONDS);
  source.loop = true;
  source.start();
  return source;
}

function shaper(context: BaseAudioContext, shape: (x: number) => number): WaveShaperNode {
  const node = context.createWaveShaper();
  const curve = new Float32Array(CURVE_SAMPLES);
  for (let i = 0; i < CURVE_SAMPLES; i++) curve[i] = shape((i / (CURVE_SAMPLES - 1)) * 2 - 1);
  node.curve = curve;
  return node;
}

/** Soft clipping: rounds off peaks and adds grit as drive rises. */
export function saturator(context: BaseAudioContext, drive: number): WaveShaperNode {
  const node = shaper(context, (x) => Math.tanh(x * drive) / Math.tanh(drive));
  node.oversample = '2x';
  return node;
}

/** Turns a −1..1 sawtooth into a sharp positive pulse at the start of each cycle: one per firing. */
export function firingPulse(context: BaseAudioContext): WaveShaperNode {
  return shaper(context, (x) => Math.exp(-((x + 1) / 2) * PULSE_DECAY));
}

/**
 * One full four-stroke cycle (two crank turns) as a periodic wave. The
 * harmonics at multiples of the cylinder count (the firings) dominate; the
 * others give the uneven character of cylinders that never fire identically.
 */
export function crankCycleWave(context: BaseAudioContext, engine: EnginePreset): PeriodicWave {
  const real = new Float32Array(CRANK_HARMONICS);
  const imag = new Float32Array(CRANK_HARMONICS);
  const halfOrder = engine.cylinders / 2;
  for (let n = 1; n < CRANK_HARMONICS; n++) {
    let amplitude: number;
    if (n % engine.cylinders === 0) {
      amplitude = 1 / Math.pow(n / engine.cylinders, 1.25 - engine.brightness * 0.6);
    } else if (n % halfOrder === 0) {
      amplitude = (engine.lumpiness * 0.7) / Math.sqrt(n);
    } else {
      amplitude = (engine.lumpiness * 0.35 * (0.4 + Math.random())) / Math.pow(n, 0.45);
    }
    const phase = Math.random() * Math.PI * 2;
    real[n] = amplitude * Math.cos(phase);
    imag[n] = amplitude * Math.sin(phase);
  }
  return context.createPeriodicWave(real, imag);
}
