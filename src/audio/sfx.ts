// One-shot sound effects: the crash (a short burst of band-passed noise that
// fades out) and the start-light beeps.

const CRASH_DURATION = 0.45;
const CRASH_BAND_FREQUENCY = 700;
const CRASH_BAND_Q = 0.8;
const CRASH_GAIN = 0.35;
/** Fade-out curve exponent: (1 - t)^3. */
const CRASH_FADE_POWER = 3;

export function playCrash(context: AudioContext): void {
  const length = Math.floor(context.sampleRate * CRASH_DURATION);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, CRASH_FADE_POWER);
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  const bandPass = context.createBiquadFilter();
  bandPass.type = 'bandpass';
  bandPass.frequency.value = CRASH_BAND_FREQUENCY;
  bandPass.Q.value = CRASH_BAND_Q;
  const volume = context.createGain();
  volume.gain.value = CRASH_GAIN;
  source.connect(bandPass);
  bandPass.connect(volume);
  volume.connect(context.destination);
  source.start();
}

/** Start-light beeps: a short low tone for each red, a longer high one for green, Hz and s. */
const BEEP_RED = { frequency: 660, duration: 0.16 };
const BEEP_GREEN = { frequency: 990, duration: 0.45 };
const BEEP_GAIN = 0.12;

export function playBeep(context: AudioContext, green: boolean): void {
  const { frequency, duration } = green ? BEEP_GREEN : BEEP_RED;
  const oscillator = context.createOscillator();
  oscillator.type = 'square';
  oscillator.frequency.value = frequency;
  const volume = context.createGain();
  const now = context.currentTime;
  volume.gain.setValueAtTime(BEEP_GAIN, now);
  volume.gain.exponentialRampToValueAtTime(0.001, now + duration);
  oscillator.connect(volume);
  volume.connect(context.destination);
  oscillator.start(now);
  oscillator.stop(now + duration);
}
