// Owns the audio context, the motor and the mute switch. Browsers only allow
// audio to start from a user gesture, so nothing is created until unlock()
// is called from the first press.

import { createMotor, type Motor, type MotorState } from './motor';
import { playBeep, playCrash } from './sfx';

type AudioContextConstructor = typeof AudioContext;

export interface Sound {
  /** Creates the audio graph on the first call; resumes it if suspended later. */
  unlock(): void;
  toggleMute(): boolean;
  readonly muted: boolean;
  updateMotor(state: Omit<MotorState, 'muted'>): void;
  crash(): void;
  /** A start-light beep: low for a red, high for green. */
  beep(green: boolean): void;
}

export function createSound(): Sound {
  let context: AudioContext | null = null;
  let motor: Motor | null = null;
  let muted = false;

  return {
    unlock() {
      if (context) {
        if (context.state === 'suspended') void context.resume();
        return;
      }
      try {
        const Ctor: AudioContextConstructor | undefined =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: AudioContextConstructor })
            .webkitAudioContext;
        if (!Ctor) return;
        context = new Ctor();
        motor = createMotor(context);
      } catch {
        context = null;
        motor = null;
      }
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    updateMotor(state) {
      motor?.update({ ...state, muted });
    },
    crash() {
      if (context && !muted) playCrash(context);
    },
    beep(green) {
      if (context && !muted) playBeep(context, green);
    },
  };
}
