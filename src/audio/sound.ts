// Owns the audio context, the engine sounds and the mute switch. Browsers only allow
// audio to start from a user gesture, so nothing is created until unlock()
// is called from the first press.

import { ENGINES, type EngineName } from './engines';
import { createMotor, type Motor, type MotorState } from './motor';
import { playBeep, playCrash } from './sfx';

type AudioContextConstructor = typeof AudioContext;

/** One car's engine to play: which engine, and what the car is doing. */
export interface EngineSound extends MotorState {
  engine: EngineName;
}

/** Each engine's share of the volume when two play at once (two players). */
const SHARED_ENGINE_LEVEL = 0.75;
/** Smoothing for the engine bus volume, seconds. */
const BUS_SMOOTHING = 0.05;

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
}

export function createSound(): Sound {
  let context: AudioContext | null = null;
  let engineBus: GainNode | null = null;
  const motors: { engine: EngineName; motor: Motor }[] = [];
  let muted = false;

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
  };
}
