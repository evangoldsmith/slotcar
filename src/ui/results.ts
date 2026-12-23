// The results card after a race: a big place badge and title, the finishing
// order with race times and gaps, tiles for best lap, clean laps and offs,
// then the race's coins counting up with a tick per step and banners (new best
// lap, class stage won, new track…) sliding in one after another. Buttons race
// again or go back to the menu.

import type { Race } from '../sim/race';
import type { RacerId } from '../sim/timing';
import type { UiSoundName } from '../audio/uiSounds';
import { byId } from './dom';
import { formatGap, formatLapTime, formatPlace } from './format';
import { formatCoins } from './unlocks';

/** What a one-player race paid, for the results card. */
export interface RaceRewardSummary {
  /** Coins the race earned. */
  coins: number;
  /** Coins held after the race. */
  balance: number;
  /** Highlights, best first, e.g. "New best lap!" or "Class B stage: 2 of 3 won". */
  banners: string[];
}

export interface ResultsActions {
  raceAgain(): void;
  openMenu(): void;
  sound(name: UiSoundName): void;
}

export interface GroupResult {
  /** The badge, e.g. "2nd" or "P3", and the title beside it. */
  badge: string;
  title: string;
  won: boolean;
  rows: readonly { name: string; time: number; you: boolean }[];
  tiles: readonly { label: string; value: string }[];
}

export interface Results {
  /** `twoPlayer` names the winner and lists both players' laps; `reward` is null when unpaid. */
  show(
    race: Race,
    order: readonly RacerId[],
    names: Record<RacerId, string>,
    twoPlayer?: boolean,
    reward?: RaceRewardSummary | null,
  ): void;
  /** A four-car race: every car in finishing order, and tiles for the people driving. */
  showGroup(result: GroupResult): void;
  hide(): void;
  readonly isOpen: boolean;
}

/** Wait after the card opens before coins count, ms (lets the win fanfare play). */
const COUNT_DELAY_MS = 700;
/** How long the coins take to count up, ms, and how many ticks are heard at most. */
const COUNT_DURATION_MS = 1000;
const COUNT_TICKS = 14;
/** Gap between banners sliding in, ms. */
const BANNER_GAP_MS = 320;

function element(tag: string, className: string, text = ''): HTMLElement {
  const el = document.createElement(tag);
  el.className = className;
  if (text) el.textContent = text;
  return el;
}

/** A labelled number tile, e.g. "Best lap / 0:12.34". */
function tile(label: string, value: string): HTMLElement {
  const box = element('div', 'results-tile');
  box.append(element('span', 'value', value), element('span', 'label', label));
  return box;
}

/** One car's line in the finishing order. */
function resultRow(
  place: number,
  name: string,
  time: number,
  gap: number,
  you: boolean,
): HTMLElement {
  const row = element('div', 'results-row' + (you ? ' you' : ''));
  row.append(
    element('span', 'place', formatPlace(place)),
    element('span', 'name', name),
    element('span', 'time', formatLapTime(time)),
    element('span', 'gap', place === 1 ? '' : formatGap(gap)),
  );
  return row;
}

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createResults(actions: ResultsActions): Results {
  const panel = byId('results');
  const badge = byId('resultsPlace');
  const title = byId('resultsTitle');
  const table = byId('resultsTable');
  const tiles = byId('resultsTiles');
  const coinRow = byId('resultsCoins');
  const coinAmount = byId('resultsCoinAmount');
  const balance = byId('resultsBalance');
  const banners = byId('resultsBanners');
  /** Pending timers and the count-up frame, cleared when the card closes. */
  let timers: number[] = [];
  let frame = 0;

  for (const [id, action] of [
    ['rAgain', actions.raceAgain],
    ['rMenu', actions.openMenu],
  ] as const) {
    const button = byId(id);
    button.addEventListener('click', (e) => {
      // After a mouse click, drop focus so Space never "presses" the button again.
      if (e.detail) button.blur();
      action();
    });
  }

  function stopAnimations(): void {
    timers.forEach((t) => clearTimeout(t));
    timers = [];
    cancelAnimationFrame(frame);
  }

  const later = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));

  /** Counts the earned coins up from 0, ticking as it goes; returns when it ends, ms. */
  function countCoins(reward: RaceRewardSummary): number {
    const final = () => {
      coinAmount.textContent = '+' + reward.coins.toLocaleString('en-US');
      balance.textContent = 'You have ' + formatCoins(reward.balance);
      coinRow.classList.add('done');
    };
    coinRow.classList.remove('done');
    balance.textContent = 'You have ' + formatCoins(reward.balance - reward.coins);
    coinAmount.textContent = '+0';
    if (reducedMotion() || reward.coins === 0) {
      final();
      return 0;
    }
    let start = 0;
    let lastTick = -1;
    later(COUNT_DELAY_MS, () => {
      const step = (now: number) => {
        start ||= now;
        const t = Math.min(1, (now - start) / COUNT_DURATION_MS);
        // Ease out, so the count slows as it lands.
        const shown = Math.round(reward.coins * (1 - (1 - t) ** 3));
        coinAmount.textContent = '+' + shown.toLocaleString('en-US');
        const tick = Math.floor(t * COUNT_TICKS);
        if (tick !== lastTick && t < 1) {
          lastTick = tick;
          actions.sound('tick');
        }
        if (t < 1) frame = requestAnimationFrame(step);
        else {
          final();
          actions.sound('purchase');
        }
      };
      frame = requestAnimationFrame(step);
    });
    return COUNT_DELAY_MS + COUNT_DURATION_MS;
  }

  /** Slides the banners in one by one after `startMs`, with a whoosh each. */
  function showBanners(lines: readonly string[], startMs: number): void {
    banners.replaceChildren(
      ...lines.map((line, i) => {
        const banner = element('div', 'results-banner', line);
        banner.style.animationDelay = startMs + i * BANNER_GAP_MS + 'ms';
        return banner;
      }),
    );
    if (reducedMotion()) return;
    lines.forEach((_, i) => later(startMs + i * BANNER_GAP_MS, () => actions.sound('banner')));
  }

  return {
    show(race, order, names, twoPlayer = false, reward = null) {
      stopAnimations();
      const winnerTime = race.standings[order[0]].finishTime ?? 0;
      const place = order.indexOf('player') + 1;
      const won = twoPlayer || place === 1;
      panel.classList.toggle('won', won);
      badge.textContent = twoPlayer ? (order[0] === 'player' ? 'P1' : 'P2') : formatPlace(place);
      title.textContent = twoPlayer
        ? (order[0] === 'player' ? 'Player 1' : 'Player 2') + ' wins!'
        : place === 1
          ? 'You win!'
          : 'So close!';

      table.replaceChildren(
        ...order.map((id, i) => {
          const time = race.standings[id].finishTime ?? 0;
          return resultRow(i + 1, names[id], time, time - winnerTime, id === 'player');
        }),
      );

      const lapCount = race.laps ?? race.player.laps;
      const people: RacerId[] = twoPlayer ? ['player', 'rival'] : ['player'];
      tiles.replaceChildren(
        ...people.flatMap((id) => {
          const standing = race.standings[id];
          const who = twoPlayer ? (id === 'player' ? 'P1 ' : 'P2 ') : '';
          const boxes = [
            tile(who + 'Best lap', formatLapTime(race.timing.cars[id].bestLap)),
            tile(who + 'Clean laps', standing.cleanLaps + '/' + lapCount),
          ];
          if (standing.penalty > 0) {
            boxes.push(tile(who + 'Jump start', '+' + standing.penalty.toFixed(1) + ' s'));
          } else {
            boxes.push(tile(who + 'Offs', String(race.timing.cars[id].deslots)));
          }
          return boxes;
        }),
      );
      tiles.classList.toggle('duo', twoPlayer);

      // Highlights the race itself shows, after the ones progress reported.
      const lines = [...(reward?.banners ?? [])];
      const bestOf = (id: RacerId) => race.timing.cars[id].bestLap ?? Infinity;
      if (race.rival && Number.isFinite(Math.min(bestOf('player'), bestOf('rival')))) {
        const fastest: RacerId = bestOf('player') <= bestOf('rival') ? 'player' : 'rival';
        if (twoPlayer) lines.push(`Fastest lap: ${fastest === 'player' ? 'P1' : 'P2'}`);
        else if (fastest === 'player') lines.push('Fastest lap of the race');
      }
      if (!twoPlayer && lapCount > 0 && race.standings.player.cleanLaps === lapCount) {
        lines.push('Clean race: no offs!');
      }

      coinRow.hidden = reward === null;
      panel.hidden = false;
      const countEnds = reward ? countCoins(reward) : 0;
      showBanners(lines, reward ? countEnds : COUNT_DELAY_MS);
    },
    showGroup(result) {
      stopAnimations();
      panel.classList.toggle('won', result.won);
      badge.textContent = result.badge;
      title.textContent = result.title;
      table.replaceChildren(
        ...result.rows.map(({ name, time, you }, i) =>
          resultRow(i + 1, name, time, time - result.rows[0].time, you),
        ),
      );
      tiles.replaceChildren(...result.tiles.map(({ label, value }) => tile(label, value)));
      tiles.classList.remove('duo');
      coinRow.hidden = true;
      panel.hidden = false;
      showBanners([], 0);
    },
    hide() {
      stopAnimations();
      panel.hidden = true;
    },
    get isOpen() {
      return !panel.hidden;
    },
  };
}
