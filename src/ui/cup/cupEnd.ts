// The end of a cup: your place, the podium, the final points, and what it
// paid and opened. Winning brings confetti and the big trophy.

import { findCup } from '../../sim/cup/cups';
import { PLAYER, standingOf, standings, type CupRun } from '../../sim/cup/cupRun';
import type { CupReward } from '../../progress/progress';
import { formatPlace } from '../format';
import { drawing, element } from '../menuKit';
import { coinBadge } from '../unlocks';
import {
  bigTrophy,
  box,
  carPicture,
  classLetter,
  cupChip,
  cupEmblem,
  placeDisc,
  placeTrophy,
  surname,
} from './cupArt';
import { cupScreen, mainButton, sideButton } from './cupScreen';
import { cupEndLine } from './cupWords';

export interface CupEndContext {
  run: CupRun;
  reward: CupReward;
  portraits: readonly string[];
  coins: number;
  cups(): void;
  again(): void;
}

const CONFETTI_COLORS = ['#ff5a4e', '#ffd23f', '#2ec4b6', '#3a7bff', '#ff7eb6'];
const CONFETTI_COUNT = 48;
/** The podium from left to right, as places. */
const PODIUM = [2, 1, 3];
const TROPHY_NAMES = ['Gold', 'Silver', 'Bronze'];

/** Falling paper, spread evenly by the golden ratio so it needs no random numbers. */
function confetti(): HTMLElement {
  const pieces = Array.from({ length: CONFETTI_COUNT }, (_, i) => {
    const piece = element('i');
    const spread = (step: number) => (i * step) % 1;
    piece.style.left = `${spread(0.618) * 100}%`;
    piece.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    piece.style.animationDuration = `${3.5 + spread(0.37) * 3}s`;
    piece.style.animationDelay = `${-spread(0.77) * 6}s`;
    return piece;
  });
  const sky = box('cup-confetti', ...pieces);
  sky.setAttribute('aria-hidden', 'true');
  return sky;
}

function rewardTile(art: Node, title: string, note: string, kind = ''): HTMLElement {
  return box(
    `cup-reward ${kind}`.trim(),
    art,
    box('', element('b', '', title), element('small', '', note)),
  );
}

function rewards({ run, reward }: CupEndContext): HTMLElement {
  const cup = findCup(run.cupId);
  const coin = element('span', 'coin');
  const tiles = [rewardTile(coin, `+${reward.coins.toLocaleString('en-US')}`, 'coins')];
  for (const level of reward.openedLevels) {
    tiles.push(
      level.cupId === cup.id
        ? rewardTile(classLetter(level.classId), `Class ${level.classId} open`, cup.name)
        : rewardTile(
            cupEmblem(level.cupId),
            `${findCup(level.cupId).name} open`,
            `Class ${level.classId}`,
          ),
    );
  }
  const tracks = reward.openedTracks.length;
  if (tracks > 0) {
    tiles.push(
      rewardTile(
        element('b', 'cup-reward-count', `+${tracks}`),
        tracks === 1 ? 'New track' : 'New tracks',
        'in quick race',
      ),
    );
  }
  const trophy = placeTrophy(reward.place);
  // A win that opens something says enough; otherwise the trophy is the news.
  if (trophy && tiles.length === 1) {
    tiles.push(
      rewardTile(
        trophy,
        `${TROPHY_NAMES[reward.place - 1]} trophy`,
        reward.newBest ? 'Best finish so far' : cup.name,
        `trophy-${reward.place}`,
      ),
    );
  }
  return box('cup-rewards', ...tiles);
}

export function buildCupEnd(context: CupEndContext): HTMLElement {
  const { run, reward, portraits } = context;
  const table = standings(run);
  const won = reward.place === 1;
  const podium = box(
    'cup-podium',
    ...PODIUM.map((place) => {
      const { driver } = table[place - 1];
      return box(
        `cup-step step-${place}`,
        carPicture(portraits[driver], 'cup-car-picture'),
        box(
          `cup-step-block place-${place}`,
          element('b', '', String(place)),
          element('span', '', surname(run.drivers[driver])),
        ),
      );
    }),
  );
  const rows = table.map(({ driver, place, perRace, total }) =>
    box(
      'cup-row cup-final-row' + (driver === PLAYER ? ' you' : ''),
      placeDisc(place),
      element('b', 'cup-row-name', run.drivers[driver].name),
      element('span', 'cup-row-sum', perRace.join(' + ')),
      element('b', 'cup-row-points', String(total)),
    ),
  );
  const buttons = won
    ? [mainButton('Back to cups', context.cups), sideButton('Race again', context.again)]
    : [mainButton('Race again', context.again), sideButton('Back to cups', context.cups)];
  const shout = won ? 'Champion!' : `${formatPlace(standingOf(run, PLAYER).place)} place`;
  return cupScreen(
    'cup-end' + (won ? ' won' : ''),
    run.cupId,
    ...(won ? [confetti()] : []),
    box(
      'cup-head',
      cupChip(findCup(run.cupId), run.classId),
      element('div', 'spacer'),
      coinBadge('span', context.coins),
    ),
    box(
      'cup-end-main',
      box(
        'cup-end-left',
        element('h2', 'cup-shout', shout),
        element('p', 'cup-note', cupEndLine(run)),
        ...(won ? [drawing('cup-big-trophy', bigTrophy(run.cupId))] : []),
        podium,
      ),
      box(
        'cup-end-right',
        box('cup-panel cup-final', element('h3', '', 'Final points'), ...rows, rewards(context)),
        box('cup-end-buttons', ...buttons),
      ),
    ),
  );
}
