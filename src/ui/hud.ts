// The in-race HUD: lap card (lap, or lap n/total in a race to the finish,
// current, best and last time, deslots, gap to the rival or ghost), speed, camera name, corner-load meter, the GO button's
// pressed state and pop-up toasts. On the test track it also shows the car's
// stat card and best lap per car beside a larger meter (styled by the
// body's mode-test class). It reads race state; it never changes it.

import type { CarDefinition } from '../sim/carStats';
import type { Race } from '../sim/race';
import { gapToRival } from '../sim/standings';
import { currentLapTime } from '../sim/timing';
import { clamp } from '../sim/math';
import { STAT_MAX } from '../sim/tuning';
import { byId } from './dom';
import { formatGap, formatLapTime, formatSpeed } from './format';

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
  /** Refreshes every readout from the race. `bestLap` is the best time to show, seconds. */
  update(race: Race, throttleHeld: boolean, bestLap: number | null): void;
  /** Text for the line that shows the rival's lap in a race (the ghost on the test track). */
  setInfo(text: string): void;
  /** Shows the stat card for a car, or hides it. */
  showCar(car: CarDefinition | null): void;
  /** Best lap per car, for the stat card: one entry per car, kept on one line each. */
  setBests(entries: readonly string[]): void;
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
  const statCard = byId('statCard');
  const statName = byId('statName');
  const statBars = byId('statBars');
  const statBests = byId('statBests');
  let toastTimeLeft = 0;

  function setText(el: HTMLElement, text: string): void {
    if (el.textContent !== text) el.textContent = text;
  }

  return {
    update(race, throttleHeld, bestLap) {
      const { player, rival, timing } = race;
      const playerTiming = timing.cars.player;
      lapNumber.textContent =
        race.laps === null
          ? 'LAP ' + (player.laps + 1)
          : 'LAP ' + Math.min(player.laps + 1, race.laps) + '/' + race.laps;
      // After the flag the clock shows the player's race time instead of the cool-down lap.
      const finishTime = race.standings.player.finishTime;
      current.textContent = formatLapTime(finishTime ?? currentLapTime(timing, 'player'));
      best.textContent = 'Best ' + formatLapTime(bestLap);
      last.textContent = 'Last ' + formatLapTime(playerTiming.lastLap);
      deslots.textContent = 'Offs ' + playerTiming.deslots;
      if (rival) {
        rivalLap.textContent =
          race.laps === null
            ? 'Rival lap ' + (rival.laps + 1)
            : 'Gap ' + formatGap(gapToRival(race.standings));
      }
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
    setInfo(text) {
      setText(rivalLap, text);
    },
    showCar(car) {
      statCard.hidden = car === null;
      if (!car) return;
      statName.textContent = car.name;
      statBars.replaceChildren(
        ...(
          [
            ['Speed', car.stats.speed],
            ['Accel', car.stats.acceleration],
            ['Handling', car.stats.handling],
          ] as const
        ).map(([label, value]) => {
          const row = document.createElement('div');
          row.className = 'stat-row';
          const name = document.createElement('span');
          name.className = 'stat-label';
          name.textContent = label;
          const bar = document.createElement('span');
          bar.className = 'stat-bar';
          for (let i = 1; i <= STAT_MAX; i++) {
            const pip = document.createElement('i');
            if (i <= value) pip.className = 'on';
            bar.append(pip);
          }
          row.append(name, bar);
          return row;
        }),
      );
    },
    setBests(entries) {
      if (statBests.dataset.key === entries.join('|')) return;
      statBests.dataset.key = entries.join('|');
      statBests.replaceChildren(
        ...entries.map((entry) => {
          const span = document.createElement('span');
          span.textContent = entry;
          return span;
        }),
      );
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
