// The HUD when four people drive: a running order with each car's color, lap
// and gap to the leader, and a GO button each along the bottom of the screen.
// One person against three rivals gets the usual HUD (hud.ts). It reads race state only.

import type { CarPaint } from '../sim/carStats';
import { gapBetween, runningOrder, type GroupRace } from '../sim/groupRace';
import { byId } from './dom';
import { formatGap } from './format';
import { element } from './menuKit';

/** The key each player holds, as shown on their GO button (see FOUR_PLAYER_KEYS in input.ts). */
const KEY_LABELS = ['W', 'V', 'P', '↑'];

export interface GroupHud {
  /** Shows the HUD for these cars, in lane order, or hides it (null). `people` adds the GO buttons. */
  show(cars: readonly { name: string; paint: CarPaint }[] | null, people?: boolean): void;
  update(race: GroupRace, held: readonly boolean[]): void;
}

export function createGroupHud(): GroupHud {
  const board = byId('groupBoard');
  const goRow = byId('groupGo');
  let rows: { row: HTMLElement; info: HTMLElement }[] = [];
  let shownOrder = '';

  return {
    show(cars, people = false) {
      board.hidden = cars === null || !people;
      goRow.hidden = cars === null || !people;
      document.body.classList.toggle('mode-group', cars !== null);
      document.body.classList.toggle('mode-group-people', cars !== null && people);
      shownOrder = '';
      rows = (cars ?? []).map(({ name, paint }) => {
        const row = element('div', 'group-row');
        row.style.setProperty('--paint', paint.body);
        const info = element('span', 'group-info');
        row.append(element('i', 'group-dot'), element('span', 'group-name', name), info);
        return { row, info };
      });
      goRow.replaceChildren(
        ...(cars ?? []).map(({ paint }, i) => {
          const go = element('div', 'group-go-btn', `P${i + 1}`);
          go.style.setProperty('--paint', paint.body);
          go.append(element('small', '', KEY_LABELS[i]));
          return go;
        }),
      );
    },
    update(race, held) {
      const order = runningOrder(race.racers);
      const leader = race.racers[order[0]];
      order.forEach((lane, place) => {
        const racer = race.racers[lane];
        const gap = place === 0 ? null : gapBetween(racer, leader);
        const lap = Math.min(racer.car.laps + 1, race.laps);
        const text =
          racer.car.mode === 'tumbling'
            ? 'OFF'
            : gap === null
              ? `Lap ${lap}/${race.laps}`
              : formatGap(gap);
        if (rows[lane].info.textContent !== text) rows[lane].info.textContent = text;
      });
      const key = order.join();
      if (key !== shownOrder) {
        shownOrder = key;
        board.replaceChildren(...order.map((lane) => rows[lane].row));
      }
      [...goRow.children].forEach((go, i) => go.classList.toggle('on', held[i]));
    },
  };
}
