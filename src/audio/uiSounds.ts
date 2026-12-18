// Menu and reward sounds, all synthesized: a soft click for buttons, a coin
// chime for purchases, an impact wrench for fitting parts, a fanfare for a
// race win, a short sigh for a loss, a bell for each time-trial medal, coin
// ticks and banner whooshes for the results card, and a chime for the final lap.

/** The sounds the menus and results can ask for. */
export type UiSoundName =
  | 'click'
  | 'tick'
  | 'banner'
  | 'finalLap'
  | 'purchase'
  | 'install'
  | 'win'
  | 'lose'
  | 'bronze'
  | 'silver'
  | 'gold';

/** Overall level of every menu sound, 0 to 1. */
const UI_GAIN = 0.5;

/** Button click: a quick downward sine blip, Hz, s and level. */
const CLICK = { from: 1400, to: 700, duration: 0.05, gain: 0.18 };

/** Coin tick while the results count up: a tiny high blip, Hz, s and level. */
const TICK = { frequency: 2350, duration: 0.035, gain: 0.08 };

/** Banner whoosh: a quick upward glide, Hz, s and level. */
const WHOOSH = { from: 420, to: 1250, duration: 0.16, gain: 0.07 };

/** Final lap: two quick bells, the second higher, Hz. */
const FINAL_LAP_BELLS = [1047, 1397];

/** Purchase: two bright notes a moment apart, Hz, s and level. */
const COIN_NOTES = [988, 1319];
const COIN_GAP = 0.07;
const COIN_DURATION = 0.32;
const COIN_GAIN = 0.16;

/** Impact wrench: a buzzing motor whine that spins up, then ratchet clicks. */
const WRENCH = {
  /** Motor whine start and end pitch, Hz. */
  whineFrom: 140,
  whineTo: 260,
  /** How long the wrench spins, s. */
  spin: 0.42,
  /** Hammer rate of the impact mechanism, hits per second. */
  hammerRate: 28,
  /** Band of the rattling metal noise, Hz, and its sharpness. */
  rattleBand: 2200,
  rattleQ: 1.2,
  gain: 0.22,
  /** Ratchet clicks after the spin: how many, how far apart (s), their band (Hz). */
  clicks: 3,
  clickGap: 0.09,
  clickBand: 3200,
  clickGain: 0.3,
};

/** Win fanfare: a rising major arpeggio and a held top note, Hz and s from the start. */
const FANFARE = [
  { frequency: 523, at: 0, duration: 0.14 },
  { frequency: 659, at: 0.12, duration: 0.14 },
  { frequency: 784, at: 0.24, duration: 0.14 },
  { frequency: 1047, at: 0.38, duration: 0.7 },
];
const FANFARE_GAIN = 0.14;

/** Loss: two soft falling notes, Hz and s from the start. */
const SIGH = [
  { frequency: 392, at: 0, duration: 0.22 },
  { frequency: 311, at: 0.2, duration: 0.45 },
];
const SIGH_GAIN = 0.12;

/** Medal bells: more and higher strikes for better medals, Hz. */
const MEDAL_BELLS: Record<'bronze' | 'silver' | 'gold', number[]> = {
  bronze: [880],
  silver: [880, 1175],
  gold: [880, 1175, 1760],
};
/** Time between bell strikes, s; how long each rings, s; level. */
const BELL_GAP = 0.13;
const BELL_RING = 1.1;
const BELL_GAIN = 0.16;
/** A bell's overtones, as multiples of the strike pitch, and their levels. */
const BELL_PARTIALS = [
  { ratio: 1, level: 1 },
  { ratio: 2.76, level: 0.35 },
  { ratio: 5.4, level: 0.12 },
];

/** Plays one menu sound now through `output`. */
export function playUiSound(context: AudioContext, output: AudioNode, name: UiSoundName): void {
  const bus = context.createGain();
  bus.gain.value = UI_GAIN;
  bus.connect(output);
  const now = context.currentTime;
  switch (name) {
    case 'click':
      sweep(context, bus, 'sine', CLICK.from, CLICK.to, now, CLICK.duration, CLICK.gain);
      break;
    case 'tick':
      tone(context, bus, 'triangle', TICK.frequency, now, TICK.duration, TICK.gain);
      break;
    case 'banner':
      sweep(context, bus, 'sine', WHOOSH.from, WHOOSH.to, now, WHOOSH.duration, WHOOSH.gain);
      break;
    case 'finalLap':
      FINAL_LAP_BELLS.forEach((frequency, i) => bell(context, bus, frequency, now + i * BELL_GAP));
      break;
    case 'purchase':
      COIN_NOTES.forEach((frequency, i) =>
        tone(context, bus, 'triangle', frequency, now + i * COIN_GAP, COIN_DURATION, COIN_GAIN),
      );
      break;
    case 'install':
      playWrench(context, bus, now);
      break;
    case 'win':
      for (const note of FANFARE) {
        tone(context, bus, 'square', note.frequency, now + note.at, note.duration, FANFARE_GAIN);
        tone(
          context,
          bus,
          'triangle',
          note.frequency / 2,
          now + note.at,
          note.duration,
          FANFARE_GAIN,
        );
      }
      break;
    case 'lose':
      for (const note of SIGH) {
        tone(context, bus, 'triangle', note.frequency, now + note.at, note.duration, SIGH_GAIN);
      }
      break;
    case 'bronze':
    case 'silver':
    case 'gold':
      MEDAL_BELLS[name].forEach((frequency, i) =>
        bell(context, bus, frequency, now + i * BELL_GAP),
      );
      break;
  }
}

/** One note that starts at `level` and fades away over `duration`. */
function tone(
  context: AudioContext,
  output: AudioNode,
  type: OscillatorType,
  frequency: number,
  start: number,
  duration: number,
  level: number,
): void {
  sweep(context, output, type, frequency, frequency, start, duration, level);
}

/** A note whose pitch glides from `from` to `to` while it fades away. */
function sweep(
  context: AudioContext,
  output: AudioNode,
  type: OscillatorType,
  from: number,
  to: number,
  start: number,
  duration: number,
  level: number,
): void {
  const oscillator = context.createOscillator();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, start);
  if (to !== from) oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
  const volume = context.createGain();
  volume.gain.setValueAtTime(0.0001, start);
  volume.gain.exponentialRampToValueAtTime(level, start + 0.005);
  volume.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(volume);
  volume.connect(output);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

/** A struck bell: a few inharmonic sine partials that ring down. */
function bell(context: AudioContext, output: AudioNode, frequency: number, start: number): void {
  for (const partial of BELL_PARTIALS) {
    // Higher overtones die away sooner, as in a real bell.
    const ring = BELL_RING / partial.ratio ** 0.5;
    tone(
      context,
      output,
      'sine',
      frequency * partial.ratio,
      start,
      ring,
      BELL_GAIN * partial.level,
    );
  }
}

/** White noise lasting `seconds`. */
function noiseBuffer(context: AudioContext, seconds: number): AudioBuffer {
  const length = Math.max(1, Math.floor(context.sampleRate * seconds));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
}

/** An impact wrench: whine plus hammering metal rattle, then ratchet clicks. */
function playWrench(context: AudioContext, output: AudioNode, start: number): void {
  const end = start + WRENCH.spin;

  // The motor: a sawtooth whine that spins up, through a low-pass to soften it.
  const motor = context.createOscillator();
  motor.type = 'sawtooth';
  motor.frequency.setValueAtTime(WRENCH.whineFrom, start);
  motor.frequency.exponentialRampToValueAtTime(WRENCH.whineTo, end);
  const soften = context.createBiquadFilter();
  soften.type = 'lowpass';
  soften.frequency.value = WRENCH.whineTo * 4;

  // The impact hammer: metal noise chopped on and off many times a second.
  const rattle = context.createBufferSource();
  rattle.buffer = noiseBuffer(context, WRENCH.spin);
  const band = context.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = WRENCH.rattleBand;
  band.Q.value = WRENCH.rattleQ;
  const hammer = context.createGain();
  hammer.gain.value = 0.5;
  const hammerLfo = context.createOscillator();
  hammerLfo.type = 'square';
  hammerLfo.frequency.value = WRENCH.hammerRate;
  const hammerDepth = context.createGain();
  hammerDepth.gain.value = 0.5;
  hammerLfo.connect(hammerDepth);
  hammerDepth.connect(hammer.gain);

  // One envelope for the whole spin: quick in, hold, quick out.
  const volume = context.createGain();
  volume.gain.setValueAtTime(0.0001, start);
  volume.gain.exponentialRampToValueAtTime(WRENCH.gain, start + 0.03);
  volume.gain.setValueAtTime(WRENCH.gain, end - 0.05);
  volume.gain.exponentialRampToValueAtTime(0.0001, end);

  motor.connect(soften);
  soften.connect(volume);
  rattle.connect(band);
  band.connect(hammer);
  hammer.connect(volume);
  volume.connect(output);
  for (const source of [motor, hammerLfo]) {
    source.start(start);
    source.stop(end + 0.02);
  }
  rattle.start(start);

  // Ratchet clicks: short bursts of bright noise as the nut seats.
  for (let i = 0; i < WRENCH.clicks; i++) {
    const at = end + 0.04 + i * WRENCH.clickGap;
    const click = context.createBufferSource();
    click.buffer = noiseBuffer(context, 0.03);
    const clickBand = context.createBiquadFilter();
    clickBand.type = 'bandpass';
    clickBand.frequency.value = WRENCH.clickBand;
    const clickVolume = context.createGain();
    clickVolume.gain.setValueAtTime(WRENCH.clickGain, at);
    clickVolume.gain.exponentialRampToValueAtTime(0.0001, at + 0.03);
    click.connect(clickBand);
    clickBand.connect(clickVolume);
    clickVolume.connect(output);
    click.start(at);
  }
}
