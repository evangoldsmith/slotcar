// The results card after a race: finishing order with each car's race time
// and the gap to the winner, then the player's best lap, clean laps and any
// jump-start penalty, then what the race earned (coins, a new track), with
// buttons to race again, open the garage or go back to the menu.

import type { Race } from '../sim/race';
import type { RacerId } from '../sim/timing';
import { byId } from './dom';
import { formatGap, formatLapTime, formatPlace } from './format';

export interface ResultsActions {
  raceAgain(): void;
  openGarage(): void;
  openMenu(): void;
}

export interface Results {
  /** `twoPlayer` names the winner and lists both players' laps; `rewards` are extra lines. */
  show(
    race: Race,
    order: readonly RacerId[],
    names: Record<RacerId, string>,
    twoPlayer?: boolean,
    rewards?: readonly string[],
  ): void;
  hide(): void;
  readonly isOpen: boolean;
}

function cell(text: string, className = ''): HTMLElement {
  const el = document.createElement('span');
  el.textContent = text;
  if (className) el.className = className;
  return el;
}

export function createResults(actions: ResultsActions): Results {
  const panel = byId('results');
  const title = byId('resultsTitle');
  const table = byId('resultsTable');
  const notes = byId('resultsNotes');
  for (const [id, action] of [
    ['rAgain', actions.raceAgain],
    ['rGarage', actions.openGarage],
    ['rMenu', actions.openMenu],
  ] as const) {
    const button = byId(id);
    button.addEventListener('click', (e) => {
      // After a mouse click, drop focus so Space never "presses" the button again.
      if (e.detail) button.blur();
      action();
    });
  }

  return {
    show(race, order, names, twoPlayer = false, rewards = []) {
      const winnerTime = race.standings[order[0]].finishTime ?? 0;
      const place = order.indexOf('player') + 1;
      title.textContent = twoPlayer
        ? (order[0] === 'player' ? 'Player 1' : 'Player 2') + ' wins!'
        : place === 1
          ? 'You win!'
          : formatPlace(place) + ' place';
      table.replaceChildren(
        ...order.map((id, i) => {
          const row = document.createElement('div');
          row.className = 'results-row' + (id === 'player' ? ' you' : '');
          const time = race.standings[id].finishTime ?? 0;
          row.append(
            cell(formatPlace(i + 1), 'place'),
            cell(names[id], 'name'),
            cell(formatLapTime(time), 'time'),
            cell(i === 0 ? '' : formatGap(time - winnerTime), 'gap'),
          );
          return row;
        }),
      );
      const lapCount = race.laps ?? race.player.laps;
      const people: RacerId[] = twoPlayer ? ['player', 'rival'] : ['player'];
      const lines = people.flatMap((id) => {
        const standing = race.standings[id];
        const who = twoPlayer ? (id === 'player' ? 'P1 ' : 'P2 ') : '';
        const parts = [
          who + 'Best lap ' + formatLapTime(race.timing.cars[id].bestLap),
          who + 'Clean laps ' + standing.cleanLaps + '/' + lapCount,
        ];
        if (standing.penalty > 0) {
          parts.push(who + 'Jump start +' + standing.penalty.toFixed(1) + ' s');
        }
        return parts;
      });
      notes.replaceChildren(
        ...lines.map((line) => cell(line)),
        ...rewards.map((line) => cell(line, 'reward')),
      );
      panel.hidden = false;
    },
    hide() {
      panel.hidden = true;
    },
    get isOpen() {
      return !panel.hidden;
    },
  };
}
