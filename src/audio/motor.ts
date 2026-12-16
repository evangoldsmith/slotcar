// One car's engine sound, synthesized live. A wave for a whole four-stroke
// cycle (with a little cycle-to-cycle wobble) goes through soft clipping and
// the exhaust's fixed resonances; each firing adds a burst of noise; the
// intake roars under load; lifting at high revs pops the exhaust. The revs
// come from a pretend gearbox (gearbox.ts) so they rise and drop with shifts.

import type { EnginePreset } from './engines';
import { createGearbox } from './gearbox';
import { crankCycleWave, firingPulse, loopingNoise, noiseBuffer, saturator } from './engineParts';

/** Output level of one engine before the shared engine bus, linear gain. */
const OUTPUT_GAIN = 0.09;
/** Engine volume at idle with no load, and the extra from full load and full revs, share of full. */
const IDLE_VOLUME = 0.5;
const LOAD_VOLUME = 0.25;
const REV_VOLUME = 0.25;
/** Crank-wave level with no load and the extra at full load, linear gain. */
const COAST_LOUDNESS = 0.35;
const LOAD_LOUDNESS = 0.65;
/** Engine load while a gear change cuts the drive, 0 to 1. */
const SHIFT_LOAD = 0.15;
/** How fast the engine load follows the throttle, per second. */
const LOAD_RATE = 18;
/** Share of the tone cutoff's rpm part that stays with no load, 0 to 1. */
const COAST_BRIGHTNESS = 0.45;
/** Share of the dry (unresonated) exhaust mixed in, linear gain. */
const DRY_EXHAUST = 0.5;
/** Low-shelf corner for the bass boost, Hz. */
const BASS_CORNER = 160;
/** Cycle-to-cycle wobble: noise low-passed at this rate, Hz, scaled to cents. */
const WOBBLE_RATE = 25;
const WOBBLE_SCALE = 6;
/** Combustion noise band, Hz, and its width as a quality factor. */
const COMBUSTION_BAND = 900;
const COMBUSTION_Q = 0.6;
/** Combustion noise level with no load is this share of full, 0 to 1 (more with load). */
const COMBUSTION_COAST_SHARE = 0.4;
/** Intake roar: band centre at idle plus per rpm, Hz, Hz per rpm. */
const INTAKE_BAND_BASE = 500;
const INTAKE_BAND_PER_RPM = 0.25;
const INTAKE_Q = 0.9;
/** Intake level with the revs at idle is this share of full, 0 to 1. */
const INTAKE_IDLE_SHARE = 0.2;
/** Overrun crackle: starts when lifting above this share of the redline, lasts this long, seconds. */
const CRACKLE_RPM_SHARE = 0.5;
const CRACKLE_SECONDS = 0.7;
/** Throttle below this counts as lifted, and load above this means the engine was working, 0 to 1. */
const CRACKLE_LIFTED = 0.2;
const CRACKLE_LOADED = 0.3;
/** Pops per second at crackle 1. */
const CRACKLE_RATE = 22;
/** Each pop: band range, Hz, and length range, seconds. */
const POP_BAND_MIN = 400;
const POP_BAND_SPAN = 1400;
const POP_SECONDS_MIN = 0.03;
const POP_SECONDS_SPAN = 0.03;
/** Off the track, the wheels spin down to rest with this time constant, seconds. */
const OFF_TRACK_SPIN_DOWN = 0.6;
/** Smoothing time constants for pitch, tone and volume, seconds. */
const PITCH_SMOOTHING = 0.03;
const TONE_SMOOTHING = 0.04;
const VOLUME_SMOOTHING = 0.05;
/** After a fade-out, the nodes stop this long later, seconds. */
const STOP_DELAY = 0.4;

export interface MotorState {
  /** Car speed along the slot, units/s. */
  speed: number;
  /** Throttle after the ramp, 0 to 1. */
  throttle: number;
  /** False while the car is flying or tumbling off the track. */
  onTrack: boolean;
}

export interface Motor {
  update(state: MotorState): void;
  /** Fades out and frees the audio nodes. */
  dispose(): void;
}

export function createMotor(
  context: AudioContext,
  destination: AudioNode,
  engine: EnginePreset,
): Motor {
  const output = context.createGain();
  output.gain.value = 0;
  output.connect(destination);
  const master = context.createGain();
  master.gain.value = OUTPUT_GAIN;
  master.connect(output);
  const tone = context.createBiquadFilter();
  tone.type = 'lowpass';
  const bass = context.createBiquadFilter();
  bass.type = 'lowshelf';
  bass.frequency.value = BASS_CORNER;
  bass.gain.value = engine.bassBoost;
  tone.connect(bass).connect(master);

  // Exhaust: the crank-cycle wave, wobbling a little, clipped and resonated.
  const crank = context.createOscillator();
  crank.setPeriodicWave(crankCycleWave(context, engine));
  const wobble = context.createBiquadFilter();
  wobble.type = 'lowpass';
  wobble.frequency.value = WOBBLE_RATE;
  const wobbleDepth = context.createGain();
  wobbleDepth.gain.value = engine.jitterCents * WOBBLE_SCALE;
  const wobbleNoise = loopingNoise(context);
  wobbleNoise.connect(wobble).connect(wobbleDepth).connect(crank.detune);
  const loudness = context.createGain();
  const clipped = saturator(context, engine.drive);
  crank.connect(loudness).connect(clipped);
  const dry = context.createGain();
  dry.gain.value = DRY_EXHAUST;
  clipped.connect(dry).connect(tone);
  for (const resonance of engine.exhaust) {
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = resonance.frequency;
    band.Q.value = resonance.q;
    const level = context.createGain();
    level.gain.value = resonance.gain;
    clipped.connect(band).connect(level).connect(tone);
  }

  // Combustion: a burst of noise on every firing.
  const firing = context.createOscillator();
  firing.type = 'sawtooth';
  const burst = context.createGain();
  burst.gain.value = 0;
  firing.connect(firingPulse(context)).connect(burst.gain);
  const combustionBand = context.createBiquadFilter();
  combustionBand.type = 'bandpass';
  combustionBand.frequency.value = COMBUSTION_BAND;
  combustionBand.Q.value = COMBUSTION_Q;
  const combustionLevel = context.createGain();
  const combustionNoise = loopingNoise(context);
  combustionNoise.connect(combustionBand).connect(burst).connect(combustionLevel).connect(tone);

  // Intake roar.
  const intakeBand = context.createBiquadFilter();
  intakeBand.type = 'bandpass';
  intakeBand.Q.value = INTAKE_Q;
  const intakeLevel = context.createGain();
  intakeLevel.gain.value = 0;
  const intakeNoise = loopingNoise(context);
  intakeNoise.connect(intakeBand).connect(intakeLevel).connect(master);

  crank.start();
  firing.start();
  const sources: AudioScheduledSourceNode[] = [
    crank,
    firing,
    wobbleNoise,
    combustionNoise,
    intakeNoise,
  ];

  const gearbox = createGearbox(engine);
  const popBuffer = noiseBuffer(context, POP_SECONDS_MIN + POP_SECONDS_SPAN + 0.02);
  let load = 0;
  let wheelSpeed = 0;
  let lastTime = context.currentTime;
  let lastRpm = engine.idleRpm;
  let crackleLeft = 0;

  function pop(at: number): void {
    const source = context.createBufferSource();
    source.buffer = popBuffer;
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = POP_BAND_MIN + Math.random() * POP_BAND_SPAN;
    const envelope = context.createGain();
    const length = POP_SECONDS_MIN + Math.random() * POP_SECONDS_SPAN;
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(0.35 + Math.random() * 0.5, at + 0.002);
    envelope.gain.exponentialRampToValueAtTime(0.001, at + length);
    source.connect(band).connect(envelope).connect(master);
    source.start(at);
    source.stop(at + length + 0.02);
  }

  return {
    update({ speed, throttle, onTrack }) {
      const time = context.currentTime;
      const dt = Math.min(0.1, Math.max(0, time - lastTime));
      lastTime = time;
      wheelSpeed = onTrack ? speed : wheelSpeed * Math.exp(-dt / OFF_TRACK_SPIN_DOWN);

      const { rpm, shifting } = gearbox.step(wheelSpeed, throttle, time);
      const targetLoad = shifting ? SHIFT_LOAD : throttle;
      load += (targetLoad - load) * Math.min(1, dt * LOAD_RATE);
      const revShare = (rpm - engine.idleRpm) / (engine.redlineRpm - engine.idleRpm);

      const cycleFrequency = rpm / 120; // four strokes take two turns of the crank
      crank.frequency.setTargetAtTime(cycleFrequency, time, PITCH_SMOOTHING);
      firing.frequency.setTargetAtTime(cycleFrequency * engine.cylinders, time, PITCH_SMOOTHING);
      loudness.gain.setTargetAtTime(COAST_LOUDNESS + load * LOAD_LOUDNESS, time, PITCH_SMOOTHING);
      const brightness = COAST_BRIGHTNESS + load * (1 - COAST_BRIGHTNESS);
      const cutoff = engine.cutoffBase + rpm * engine.cutoffPerRpm * brightness;
      tone.frequency.setTargetAtTime(cutoff, time, TONE_SMOOTHING);
      const combustion = engine.combustionNoise * (COMBUSTION_COAST_SHARE + load);
      combustionLevel.gain.setTargetAtTime(combustion, time, PITCH_SMOOTHING);
      intakeBand.frequency.setTargetAtTime(
        INTAKE_BAND_BASE + rpm * INTAKE_BAND_PER_RPM,
        time,
        TONE_SMOOTHING,
      );
      const intake = engine.intakeNoise * load * (INTAKE_IDLE_SHARE + revShare);
      intakeLevel.gain.setTargetAtTime(intake, time, VOLUME_SMOOTHING);
      const volume = IDLE_VOLUME + LOAD_VOLUME * load + REV_VOLUME * revShare;
      output.gain.setTargetAtTime(volume, time, VOLUME_SMOOTHING);

      const lifted = throttle < CRACKLE_LIFTED && load > CRACKLE_LOADED;
      if (lifted && lastRpm > engine.redlineRpm * CRACKLE_RPM_SHARE) crackleLeft = CRACKLE_SECONDS;
      if (crackleLeft > 0) {
        crackleLeft -= dt;
        if (Math.random() < dt * CRACKLE_RATE * engine.crackle) pop(time + Math.random() * dt);
      }
      lastRpm = rpm;
    },
    dispose() {
      const time = context.currentTime;
      output.gain.cancelScheduledValues(time);
      output.gain.setTargetAtTime(0, time, VOLUME_SMOOTHING);
      for (const source of sources) source.stop(time + STOP_DELAY);
      setTimeout(() => output.disconnect(), STOP_DELAY * 1000 + 100);
    },
  };
}
