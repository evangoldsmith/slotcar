// The motor: a sawtooth and a square wave an octave apart through a low-pass
// filter, like a small electric motor whining. Pitch follows speed; it is
// louder on throttle and silent when stopped or off the track.

/** Motor pitch at rest, Hz. */
const BASE_PITCH = 50;
/** Extra pitch per unit/s of speed, Hz. */
const PITCH_PER_SPEED = 7.5;
/** The square wave plays at this share of the main pitch (an octave down). */
const SUB_OSCILLATOR_RATIO = 0.5;
const LOW_PASS_FREQUENCY = 1100;
/** Volume while coasting and the extra on throttle (linear gain). */
const COAST_GAIN = 0.02;
const THROTTLE_EXTRA_GAIN = 0.03;
/** Below this speed the motor is silent, units/s. */
const SILENT_BELOW_SPEED = 0.2;
/** Smoothing time constants for pitch and volume changes, seconds. */
const PITCH_SMOOTHING = 0.04;
const GAIN_SMOOTHING = 0.05;

export interface MotorState {
  speed: number;
  throttleHeld: boolean;
  onTrack: boolean;
  muted: boolean;
}

export interface Motor {
  update(state: MotorState): void;
}

export function createMotor(context: AudioContext): Motor {
  const main = context.createOscillator();
  main.type = 'sawtooth';
  const sub = context.createOscillator();
  sub.type = 'square';
  const lowPass = context.createBiquadFilter();
  lowPass.type = 'lowpass';
  lowPass.frequency.value = LOW_PASS_FREQUENCY;
  const volume = context.createGain();
  volume.gain.value = 0;
  main.connect(lowPass);
  sub.connect(lowPass);
  lowPass.connect(volume);
  volume.connect(context.destination);
  main.start();
  sub.start();

  return {
    update({ speed, throttleHeld, onTrack, muted }) {
      const now = context.currentTime;
      const pitch = BASE_PITCH + speed * PITCH_PER_SPEED;
      main.frequency.setTargetAtTime(pitch, now, PITCH_SMOOTHING);
      sub.frequency.setTargetAtTime(pitch * SUB_OSCILLATOR_RATIO, now, PITCH_SMOOTHING);
      const silent = muted || !onTrack || speed < SILENT_BELOW_SPEED;
      const gain = silent ? 0 : COAST_GAIN + (throttleHeld ? THROTTLE_EXTRA_GAIN : 0);
      volume.gain.setTargetAtTime(gain, now, GAIN_SMOOTHING);
    },
  };
}
