// One-shot sound effects. For now just the crash: a short burst of
// band-passed noise that fades out.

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
