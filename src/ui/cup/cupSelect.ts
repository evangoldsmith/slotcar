// The Cups screen: your cars to pick from, then a card per cup with its
// emblem, its three tracks (quarter-final, semi-final, final) and a row for
// each class. A row is won (gold trophy), open (Enter, if your car is of that
// class) or locked with what to win to open it.

import { CAR_CLASSES, type CarClassId } from '../../sim/carClass';
import type { CarDefinition } from '../../sim/carStats';
import { CUPS, cupPoints, type CupDefinition } from '../../sim/cup/cups';
import type { Progress } from '../../progress/progress';
import { carIcon } from '../carArt';
import { classBadge, fittedRating } from '../classBadge';
import { formatPlace } from '../format';
import { LOCK_ICON } from '../menuArt';
import { button, drawing, element, screenHeader } from '../menuKit';
import { CUP_COLORS, cupEmblem, ROUND_TAGS, trackName, trackThumb, trophy } from './cupArt';

export interface CupSelectContext {
  /** The player's cars (owned ones are offered). */
  cars: readonly CarDefinition[];
  progress: Progress;
  /** The car picked to enter with. */
  pick: CarDefinition;
  choose(car: CarDefinition): void;
  enter(cup: CupDefinition, classId: CarClassId): void;
  back(): void;
}

function carStrip(ctx: CupSelectContext): HTMLElement {
  const box = element('div', 'cup-cars');
  box.append(element('span', 'menu-label', 'Your car'));
  const row = element('div', 'cup-car-row');
  row.setAttribute('role', 'radiogroup');
  row.setAttribute('aria-label', 'Car');
  for (const car of ctx.cars.filter((c) => ctx.progress.ownsCar(c))) {
    const card = element('button', 'car-card');
    card.type = 'button';
    card.setAttribute('role', 'radio');
    card.setAttribute('aria-checked', String(car.id === ctx.pick.id));
    card.onclick = () => ctx.choose(car);
    const name = element('span', 'car-name', car.shortName);
    name.append(' ', classBadge(fittedRating(car, ctx.progress)));
    card.append(carIcon(car), name);
    row.append(card);
  }
  box.append(row);
  return box;
}

function levelRow(ctx: CupSelectContext, cup: CupDefinition, classId: CarClassId): HTMLElement {
  const { progress } = ctx;
  const letter = element('span', `cup-class class-${classId.toLowerCase()}`, classId);
  const lock = progress.cupLock(cup.id, classId);
  if (lock) {
    const row = element('div', 'cup-level locked');
    const text = element('span', 'cup-level-text');
    text.append(element('b', '', `Class ${classId}`), element('small', '', `Locked · ${lock}`));
    row.append(letter, text, drawing('cup-level-lock', LOCK_ICON));
    return row;
  }
  const best = progress.cupBest(cup.id, classId);
  const won = best === 1;
  const carClass = fittedRating(ctx.pick, progress).carClass.id;
  const fits = carClass === classId;
  const row = button('', 'cup-level' + (fits ? ' fits' : ''), () => ctx.enter(cup, classId));
  row.disabled = !fits;
  const text = element('span', 'cup-level-text');
  const note =
    best === null
      ? 'Not raced yet'
      : won
        ? `Won · ${cupPoints(1)} pts`
        : `Best finish ${formatPlace(best)} · ${cupPoints(best)} pts`;
  text.append(element('b', '', `Class ${classId}`), element('small', '', note));
  const tag = fits
    ? element('span', 'cup-level-tag enter', won ? 'Race again' : 'Enter')
    : element('span', 'cup-level-tag', `Needs a class ${classId} car`);
  row.append(letter, text);
  if (won) row.append(drawing('cup-level-trophy', trophy()));
  row.append(tag);
  row.setAttribute('aria-label', `${cup.name}, class ${classId}: ${note}`);
  return row;
}

function cupCard(ctx: CupSelectContext, cup: CupDefinition, index: number): HTMLElement {
  const colors = CUP_COLORS[cup.id] ?? CUP_COLORS.pinecone;
  const card = element('section', 'cup-card');
  const band = element('div', 'cup-band');
  band.style.background = colors.band;
  const title = element('div', 'cup-band-text');
  title.append(
    element('span', 'cup-band-number', `Cup ${index + 1}`),
    element('h3', '', cup.name),
    element('span', 'cup-band-tagline', cup.tagline),
  );
  band.append(cupEmblem(cup.id), title);
  const tracks = element('div', 'cup-tracks');
  cup.tracks.forEach((trackId, round) => {
    const figure = element('figure', 'cup-track');
    const caption = element('figcaption', '', trackName(trackId));
    caption.style.background = colors.tint;
    figure.append(trackThumb(trackId, ROUND_TAGS[round]), caption);
    tracks.append(figure);
  });
  const levels = element('div', 'cup-levels');
  for (const { id } of CAR_CLASSES) levels.append(levelRow(ctx, cup, id));
  card.append(band, tracks, levels);
  return card;
}

export function buildCupSelect(ctx: CupSelectContext): HTMLElement[] {
  const grid = element('div', 'cup-grid');
  CUPS.forEach((cup, i) => grid.append(cupCard(ctx, cup, i)));
  const { carClass, rating } = fittedRating(ctx.pick, ctx.progress);
  const note = element(
    'p',
    'menu-note cup-foot',
    `${ctx.pick.name} · rating ${rating} · class ${carClass.id}. A cup level takes cars of its class. ` +
      'Three knockout races; lose once and you are out. Win the final to open the next class.',
  );
  return [screenHeader('Cups', ctx.progress.coins, ctx.back), carStrip(ctx), grid, note];
}
