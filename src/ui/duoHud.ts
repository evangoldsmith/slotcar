// The two-player HUD: a small lap card per player (lap n/total, current
// time, deslots and the gap to the other player) placed over that player's
// half of a split screen, and a GO button per player. It reads race state
// only.

import type { CarPaint } from '../sim/carStats';
import type { Race } from '../sim/race';
import { gapToRival, playerPlace } from '../sim/standings';
import { currentLapTime, type RacerId } from '../sim/timing';
import { setClockText } from './clockDigits';
import { byId } from './dom';
import { formatGap, formatLapTime, formatPlace } from './format';

export interface DuoHud {
  /** Shows the HUD for two players with these names and paints, or hides it (null). */
  show(players: Record<RacerId, { name: string; paint: CarPaint }> | null): void;
  /** `stacked` is true when the split is top and bottom; `held` is each player's throttle. */
  update(race: Race, held: readonly [boolean, boolean], stacked: boolean): void;
}

export function createDuoHud(): DuoHud {
  const root = byId('duo');
  const cards = [byId('duoP1'), byId('duoP2')];
  const goButtons = [byId('go1'), byId('go2')];
  const parts = cards.map((card) => ({
    name: card.querySelector<HTMLElement>('.duo-name'),
    lap: card.querySelector<HTMLElement>('.duo-lap'),
    time: card.querySelector<HTMLElement>('.duo-time'),
    info: card.querySelector<HTMLElement>('.duo-info'),
  }));
  const ids: RacerId[] = ['player', 'rival'];

  const set = (el: HTMLElement | null, text: string) => {
    if (el && el.textContent !== text) el.textContent = text;
  };

  return {
    show(players) {
      root.hidden = players === null;
      document.body.classList.toggle('mode-duo', players !== null);
      if (!players) return;
      ids.forEach((id, i) => {
        set(parts[i].name, players[id].name);
        cards[i].style.setProperty('--paint', players[id].paint.body);
      });
    },
    update(race, held, stacked) {
      root.classList.toggle('stacked', stacked);
      const gap = gapToRival(race.standings);
      const firstPlace = playerPlace(race.standings);
      ids.forEach((id, i) => {
        const car = id === 'player' ? race.player : race.rival;
        if (!car) return;
        const total = race.laps;
        const lap = Math.min(car.laps + 1, total ?? Infinity);
        set(parts[i].lap, 'LAP ' + lap + (total === null ? '' : '/' + total));
        const finish = race.standings[id].finishTime;
        const { time } = parts[i];
        if (time) setClockText(time, formatLapTime(finish ?? currentLapTime(race.timing, id)));
        // The gap is player 1's; player 2 sees it the other way round.
        const ownGap = gap === null ? null : id === 'player' ? gap : -gap;
        const place =
          firstPlace === null
            ? ''
            : formatPlace(id === 'player' ? firstPlace : 3 - firstPlace) + ' · ';
        set(
          parts[i].info,
          place + 'Gap ' + formatGap(ownGap) + ' · Offs ' + race.timing.cars[id].deslots,
        );
        goButtons[i].classList.toggle('on', held[i]);
      });
    },
  };
}
