// The Cups screen: a class switch and a poster per cup with its tracks and
// your best finish there, or what opens it. The backdrop follows the cup.

import { CAR_CLASSES, classOf, type CarClassId } from '../../sim/carClass';
import type { CarDefinition } from '../../sim/carStats';
import { CUPS, type CupDefinition } from '../../sim/cup/cups';
import type { Progress } from '../../progress/progress';
import { formatPlace } from '../format';
import { button, element } from '../menuKit';
import { coinBadge } from '../unlocks';
import {
  box,
  classLetter,
  cupEmblem,
  icon,
  placeTrophy,
  rays,
  shortTrackName,
  trackPicture,
} from './cupArt';
import { cupHeader, cupScreen, mainButton } from './cupScreen';

export interface CupSelectContext {
  cars: readonly CarDefinition[];
  progress: Progress;
  classId: CarClassId;
  cup: CupDefinition;
  pickClass(classId: CarClassId): void;
  pickCup(cup: CupDefinition): void;
  back(): void;
  next(): void;
}

function classSwitch({ cars, classId, pickClass }: CupSelectContext): HTMLElement {
  const row = box('cup-classes');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', 'Class');
  for (const { id } of CAR_CLASSES) {
    const tab = button('', 'cup-class-tab', () => pickClass(id));
    tab.setAttribute('aria-pressed', String(id === classId));
    tab.setAttribute('aria-label', `Class ${id}`);
    const names = cars.filter((car) => classOf(car).id === id).map((car) => car.shortName);
    const text = box('', element('b', '', `Class ${id}`), element('small', '', names.join(', ')));
    tab.append(classLetter(id), text);
    row.append(tab);
  }
  return row;
}

/** The poster's bottom strip: the trophy and best finish, "Not raced yet", or what opens the cup. */
function status(context: CupSelectContext, cup: CupDefinition): (Node | string)[] {
  const { progress, classId } = context;
  const lock = progress.cupLock(cup.id, classId);
  if (lock) return [icon('lock'), `${lock} to open`];
  const best = progress.cupBest(cup.id, classId);
  if (best === null) return ['Not raced yet'];
  const trophy = placeTrophy(best);
  return [...(trophy ? [trophy] : []), best === 1 ? 'Won' : `Best finish ${formatPlace(best)}`];
}

function poster(context: CupSelectContext, cup: CupDefinition): HTMLElement {
  const open = context.progress.isCupOpen(cup.id, context.classId);
  const card = button('', `cup-poster ${cup.id}`, () => context.pickCup(cup));
  card.classList.toggle('locked', !open);
  card.setAttribute('aria-pressed', String(cup.id === context.cup.id));
  const title = box(
    'cup-poster-title',
    element('b', '', cup.name),
    element('small', '', cup.tagline),
  );
  const tracks = cup.tracks.map((id) =>
    box('cup-poster-track', trackPicture(id), shortTrackName(id)),
  );
  card.append(
    box('cup-poster-top', rays(), cupEmblem(cup.id), title),
    box('cup-poster-tracks', ...tracks),
    box('cup-poster-status', ...status(context, cup)),
  );
  return card;
}

export function buildCupSelect(context: CupSelectContext): HTMLElement {
  const { progress, cup, classId } = context;
  const go = progress.isCupOpen(cup.id, classId)
    ? mainButton('Choose your car', context.next)
    : box('cup-locked', icon('lock'), 'Locked');
  return cupScreen(
    'cup-select',
    cup.id,
    cupHeader('Cups', context.back, coinBadge('span', progress.coins)),
    classSwitch(context),
    box('cup-posters', ...CUPS.map((c) => poster(context, c))),
    box(
      'cup-foot',
      element('p', 'cup-note', '3 races, same 4 drivers. Most points takes the cup.'),
      go,
    ),
  );
}
