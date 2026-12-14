// The in-race HUD: lap card (lap, current, best and last time, deslots,
// rival lap), speed, camera name, corner-load meter, the GO button's pressed
// state and pop-up toasts. It reads race state; it never changes it.

import type { Race } from '../sim/race';
import { currentLapTime } from '../sim/timing';
import { clamp } from '../sim/math';
import { byId } from './dom';
import { formatLapTime, formatSpeed } from './format';

/** Seconds a toast stays up. */
const TOAST_DURATION = 1.3;
/** Corner load shown at the meter's full width (the tick marks 1.0). */
const METER_FULL_LOAD = 1.25;
const METER_SAFE_COLOR = '#5bc26a';
const METER_WARNING_COLOR = '#ffc23f';
const METER_SLIDING_COLOR = '#ff5a4e';
/** Load above which the meter turns yellow. */
const METER_WARNING_LOAD = 0.8;

export interface Hud {
  /** Refreshes every readout from the race. */
  update(race: Race, throttleHeld: boolean): void;
  showToast(message: string, small?: boolean): void;
  setCameraName(name: string): void;
  /** Counts down the toast timer. */
  tick(dt: number): void;
}

export function createHud(): Hud {
  const lapNumber = byId('lapN');
  const current = byId('cur');
  const best = byId('best');
  const last = byId('last');
  const deslots = byId('offs');
  const rivalLap = byId('rival');
  const speed = byId('spd');
  const cameraName = byId('camName');
  const meter = byId('meter');
  const meterFill = byId('fill');
  const goButton = byId('go');
  const toast = byId('toast');
  let toastTimeLeft = 0;

  return {
    update(race, throttleHeld) {
      const { player, rival, timing } = race;
      const playerTiming = timing.cars.player;
      lapNumber.textContent = 'LAP ' + (player.laps + 1);
      current.textContent = formatLapTime(currentLapTime(timing, 'player'));
      best.textContent = 'Best ' + formatLapTime(playerTiming.bestLap);
      last.textContent = 'Last ' + formatLapTime(playerTiming.lastLap);
      deslots.textContent = 'Offs ' + playerTiming.deslots;
      rivalLap.textContent = rival ? 'Rival lap ' + (rival.laps + 1) : '';
      speed.textContent = formatSpeed(player.speed);

      const load = player.mode === 'tumbling' ? 0 : player.cornerLoad;
      meterFill.style.width = clamp(load / METER_FULL_LOAD, 0, 1) * 100 + '%';
      meterFill.style.background =
        load > 1
          ? METER_SLIDING_COLOR
          : load > METER_WARNING_LOAD
            ? METER_WARNING_COLOR
            : METER_SAFE_COLOR;
      meter.classList.toggle('hot', player.slip > 0);
      goButton.classList.toggle('on', throttleHeld);
    },
    showToast(message, small = false) {
      toast.textContent = message;
      toast.classList.toggle('small', small);
      toast.classList.add('show');
      toastTimeLeft = TOAST_DURATION;
    },
    setCameraName(name) {
      cameraName.textContent = name;
    },
    tick(dt) {
      if (toastTimeLeft > 0 && (toastTimeLeft -= dt) <= 0) toast.classList.remove('show');
    },
  };
}
