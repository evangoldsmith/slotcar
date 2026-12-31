// The in-race HUD: the clock with a pip per lap, the player's place and the
// gaps to the cars around them, the GO dial (corner load wrapped round the
// button, speed below it), the "Let go!" warning, pop-up toasts, and an info
// line for the ghost or the next medal. On the test track it also shows the
// car's stat card and best lap per car. It reads race state; it never changes it.

import type { CarDefinition } from '../sim/carStats';
import type { Race } from '../sim/race';
import { comesOffIfHeld, loadShare } from '../sim/fallRisk';
import { currentLapTime } from '../sim/timing';
import { clamp } from '../sim/math';
import { STAT_MAX } from '../sim/tuning';
import { setClockText } from './clockDigits';
import { byId } from './dom';
import { formatGap, formatLapTime, formatPlace, formatSpeed } from './format';
import { element } from './menuKit';
import type { RaceField } from './raceField';

/** Seconds a toast stays up. */
const TOAST_DURATION = 1.3;
/** Share of the load the car can hold at the end of the gauge (its tick, drawn in index.html, marks 1). */
const METER_FULL_SHARE = 1.25;
const METER_SAFE_COLOR = '#5bc26a';
const METER_SLIDING_COLOR = '#ffc23f';
const METER_DANGER_COLOR = '#ff5a4e';

/** The parts of a race the HUD shows. */
export type HudRace = Pick<Race, 'track' | 'player' | 'timing' | 'laps' | 'standings'>;

export interface Hud {
  /**
   * Refreshes every readout from the race. `bestLap` is the best time to show,
   * seconds; `field` is the place and the cars around, or null without rivals.
   */
  update(
    race: HudRace,
    throttleHeld: boolean,
    bestLap: number | null,
    field: RaceField | null,
  ): void;
  /** Text for the line that shows the ghost or the next medal. */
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
  const lapPips = byId('lapPips');
  const clock = byId('clock');
  const current = byId('cur');
  const best = byId('best');
  const rivalGaps = byId('rivalGaps');
  const info = byId('rival');
  const infoRow = byId('infoRow');
  const place = byId('pos');
  let shownPlace: number | null = null;
  let shownRivals = '';
  let shownLaps = '';
  const speed = byId('spd').querySelector('b');
  const cameraName = byId('camName');
  const meter = byId('meter');
  const meterFill = byId('fill');
  const goButton = byId('go');
  const letGo = byId('letGo');
  const toast = byId('toast');
  const statCard = byId('statCard');
  const statName = byId('statName');
  const statBars = byId('statBars');
  const statBests = byId('statBests');
  let toastTimeLeft = 0;

  function setText(el: HTMLElement, text: string): void {
    if (el.textContent !== text) el.textContent = text;
  }

  /** One pip per lap: done, this one, still to come. */
  function showLaps(lap: number, laps: number | null): void {
    const key = lap + '/' + laps;
    if (key === shownLaps) return;
    shownLaps = key;
    clock.classList.toggle('racing', laps !== null);
    setText(lapNumber, 'LAP ' + (laps === null ? lap : key));
    lapPips.replaceChildren(
      ...Array.from({ length: laps ?? 0 }, (_, i) =>
        element('i', i + 1 < lap ? 'done' : i + 1 === lap ? 'now' : ''),
      ),
    );
  }

  function showPlace(now: number | null): void {
    if (now === shownPlace) return;
    shownPlace = now;
    place.hidden = now === null;
    if (now === null) return;
    place.textContent = formatPlace(now);
    place.classList.toggle('first', now === 1);
    // Replay the pop each time the place changes.
    place.classList.remove('bump');
    void place.offsetWidth;
    place.classList.add('bump');
  }

  function showRivals(field: RaceField | null): void {
    const rivals = field?.rivals ?? [];
    const key = rivals.map(({ name, color, gap }) => name + color + formatGap(gap)).join('|');
    if (key === shownRivals) return;
    shownRivals = key;
    rivalGaps.replaceChildren(
      ...rivals.map(({ name, color, gap }) => {
        const pill = element('div', 'rival-gap');
        const dot = element('i', 'rival-dot');
        dot.style.background = color;
        pill.append(dot, element('span', 'rival-name', name), element('b', '', formatGap(gap)));
        return pill;
      }),
    );
  }

  return {
    update(race, throttleHeld, bestLap, field) {
      const { player, timing } = race;
      showLaps(Math.min(player.laps + 1, race.laps ?? Infinity), race.laps);
      // After the flag the clock shows the player's race time instead of the cool-down lap.
      const finishTime = race.standings.player.finishTime;
      setClockText(current, formatLapTime(finishTime ?? currentLapTime(timing, 'player')));
      setText(best, 'Best ' + formatLapTime(bestLap));
      showPlace(field?.place ?? null);
      showRivals(field);
      infoRow.hidden = field !== null || !info.textContent;
      if (speed) setText(speed, String(parseInt(formatSpeed(player.speed), 10)));

      const load = loadShare(player);
      const share = clamp(load / METER_FULL_SHARE, 0, 1);
      // Red means it: while GO is held, only if holding on takes the car off.
      const lane = race.track.lanes[player.laneIndex];
      const danger = throttleHeld ? comesOffIfHeld(player, lane) : load >= 1;
      // The gauge is 100 long; an empty one is hidden, as its round end would still show.
      meterFill.style.strokeDasharray = share * 100 + ' 200';
      meterFill.style.opacity = share > 0 ? '1' : '0';
      meterFill.style.stroke = danger
        ? METER_DANGER_COLOR
        : player.slip > 0
          ? METER_SLIDING_COLOR
          : METER_SAFE_COLOR;
      meter.classList.toggle('hot', danger);
      goButton.classList.toggle('on', throttleHeld);
      // A toast sits in the same place and wins.
      letGo.classList.toggle('show', danger && throttleHeld && toastTimeLeft <= 0);
    },
    setInfo(text) {
      setText(info, text);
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
