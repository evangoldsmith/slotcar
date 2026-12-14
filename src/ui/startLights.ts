// The start-lights panel at the top of the screen: three lamps that turn red
// one by one, then all green. It hides a moment after green.

import type { StartLights } from '../sim/startLights';
import { START_LIGHT_COUNT } from '../sim/tuning';
import { byId } from './dom';

/** The lamps stay green this long after the start, seconds. */
const GREEN_SHOWN_FOR = 1.2;

export interface StartLightsView {
  /** `clock` is the race clock, seconds since green. */
  update(lights: StartLights | null, clock: number): void;
}

export function createStartLightsView(): StartLightsView {
  const panel = byId('lights');
  const lamps: HTMLElement[] = [];
  for (let i = 0; i < START_LIGHT_COUNT; i++) {
    const lamp = document.createElement('i');
    lamps.push(lamp);
  }
  panel.replaceChildren(...lamps);
  let shownKey = '';

  return {
    update(lights, clock) {
      const phase = lights?.phase;
      const visible = phase === 'lights' || (phase === 'green' && clock < GREEN_SHOWN_FOR);
      const key = visible && lights ? phase + lights.reds : 'hidden';
      if (key === shownKey) return;
      shownKey = key;
      panel.hidden = !visible;
      if (!lights) return;
      lamps.forEach((lamp, i) => {
        lamp.className = phase === 'green' ? 'green' : i < lights.reds ? 'red' : '';
      });
    },
  };
}
