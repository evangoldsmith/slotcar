// Owns the audio context, the engine sounds and the mute switch. Browsers only allow
// audio to start from a user gesture, so nothing is created until unlock()
// is called from the first press.

import { ENGINES, type EngineName } from './engines';
import { createMotor, type Motor, type MotorState } from './motor';
import { playBeep, playCrash } from './sfx';
import { playUiSound, type UiSoundName } from './uiSounds';

type AudioContextConstructor = typeof AudioContext;

/** One car's engine to play: which engine, and what the car is doing. */
export interface EngineSound extends MotorState {
  engine: EngineName;
}

/** Each engine's share of the volume when two play at once (two players). */
const SHARED_ENGINE_LEVEL = 0.75;
/** Smoothing for the engine bus volume, seconds. */
const BUS_SMOOTHING = 0.05;
/** The tunnel echo: delay, seconds; share fed back into the delay; level of the echo. */
const ECHO_DELAY = 0.09;
const ECHO_FEEDBACK = 0.35;
const ECHO_LEVEL = 0.4;
/** Time constant for fading the echo in and out, seconds (about 0.2 s to settle). */
const ECHO_FADE = 0.06;
/** A click this soon after another menu sound is the same press, so it stays quiet, ms. */
const CLICK_AFTER_SOUND_MS = 80;

export interface Sound {
  /** Creates the audio graph on the first call; resumes it if suspended later. */
  unlock(): void;
  toggleMute(): boolean;
  readonly muted: boolean;
  /** Plays one engine per entry (the cars the players drive); an empty list silences them all. */
  updateEngines(engines: readonly EngineSound[]): void;
  crash(): void;
  /** A start-light beep: low for a red, high for green. */
  beep(green: boolean): void;
  /** Fades the tunnel echo on the engines in or out. */
  setEcho(on: boolean): void;
  /**
   * A menu or reward sound. A 'click' right after another menu sound is
   * dropped, so a button that plays its own sound doesn't click as well.
   */
  ui(name: UiSoundName): void;
}

/** Sends the bus through a short feedback delay whose level fades in and out. */
function createEcho(context: AudioContext, bus: GainNode): GainNode {
  const delay = context.createDelay(1);
  delay.delayTime.value = ECHO_DELAY;
  const feedback = context.createGain();
  feedback.gain.value = ECHO_FEEDBACK;
  const wet = context.createGain();
  wet.gain.value = 0;
  bus.connect(delay);
  delay.connect(feedback);
  feedback.connect(delay);
  delay.connect(wet);
  wet.connect(context.destination);
  return wet;
}

export function createSound(): Sound {
  let context: AudioContext | null = null;
  let engineBus: GainNode | null = null;
  let echo: GainNode | null = null;
  let echoOn = false;
  const motors: { engine: EngineName; motor: Motor }[] = [];
  let muted = false;
  let lastUiSound = -Infinity;

  return {
    unlock() {
      if (context) {
        if (context.state === 'suspended' && !document.hidden) void context.resume();
        return;
      }
      try {
        const Ctor: AudioContextConstructor | undefined =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: AudioContextConstructor })
            .webkitAudioContext;
        if (!Ctor) return;
        context = new Ctor();
        engineBus = context.createGain();
        engineBus.connect(context.destination);
        echo = createEcho(context, engineBus);
        // A hidden tab stops drawing frames, so the engines would hold their
        // last note forever: pause all audio while the page is out of sight.
        const audio = context;
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) void audio.suspend();
          else void audio.resume();
        });
      } catch {
        context = null;
        engineBus = null;
        echo = null;
      }
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    updateEngines(engines) {
      if (!context || !engineBus) return;
      // Drop engines that are no longer wanted or have changed car.
      for (let slot = motors.length - 1; slot >= 0; slot--) {
        if (slot >= engines.length || motors[slot].engine !== engines[slot].engine) {
          motors[slot].motor.dispose();
          motors.splice(slot, 1);
        }
      }
      for (let slot = motors.length; slot < engines.length; slot++) {
        const engine = engines[slot].engine;
        motors.push({ engine, motor: createMotor(context, engineBus, ENGINES[engine]) });
      }
      engines.forEach((state, slot) => motors[slot].motor.update(state));
      const level = muted ? 0 : engines.length > 1 ? SHARED_ENGINE_LEVEL : 1;
      engineBus.gain.setTargetAtTime(level, context.currentTime, BUS_SMOOTHING);
    },
    crash() {
      if (context && !muted) playCrash(context);
    },
    beep(green) {
      if (context && !muted) playBeep(context, green);
    },
    ui(name) {
      if (!context || muted) return;
      const now = performance.now();
      if (name === 'click' && now - lastUiSound < CLICK_AFTER_SOUND_MS) return;
      lastUiSound = now;
      playUiSound(context, context.destination, name);
    },
    setEcho(on) {
      if (!context || !echo || on === echoOn) return;
      echoOn = on;
      echo.gain.setTargetAtTime(on ? ECHO_LEVEL : 0, context.currentTime, ECHO_FADE);
    },
  };
}
