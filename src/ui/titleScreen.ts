// The title screen: a strip with the player's coins, medals, cars and
// tracks, sound and settings buttons, the Flat Out logo, and a big tile for
// each mode (Quick race, Cups, Time trial, Garage) with a line on where the
// player stands in it.

import { MEDALS, type Medal } from '../progress/progression';
import {
  CUP_ART,
  DEBUG_ICON,
  FLAGS_ART,
  GARAGE_ART,
  SETTINGS_ICON,
  SOUND_OFF_ICON,
  SOUND_ON_ICON,
  STOPWATCH_ART,
} from './menuArt';
import { drawing, element, iconButton, medalDot } from './menuKit';
import { coinBadge } from './unlocks';

export interface TitleInfo {
  coins: number;
  /** How many tracks have each medal (a silver counts as a bronze too). */
  medalCounts: Record<Medal, number>;
  carsOwned: number;
  carsTotal: number;
  tracksOpen: number;
  tracksTotal: number;
  /** One line on each mode tile. */
  quickRaceNote: string;
  cupsNote: string;
  timeTrialNote: string;
  garageNote: string;
  muted: boolean;
}

export interface TitleActions {
  quickRace(): void;
  cups(): void;
  timeTrial(): void;
  garage(): void;
  settings(): void;
  /** Left out when the debug tools aren't available. */
  debug?(): void;
  toggleSound(): void;
}

function profileStrip(info: TitleInfo): HTMLElement {
  const strip = element('div', 'profile-strip');
  const medals = element('span', 'profile-medals');
  medals.setAttribute(
    'aria-label',
    `Medals: ${info.medalCounts.gold} gold, ${info.medalCounts.silver} silver, ${info.medalCounts.bronze} bronze`,
  );
  for (const medal of [...MEDALS].reverse()) {
    const count = element('span', 'profile-medal');
    count.append(medalDot(medal), String(info.medalCounts[medal]));
    medals.append(count);
  }
  strip.append(
    coinBadge('span', info.coins),
    element('span', 'profile-sep'),
    medals,
    element('span', 'profile-sep'),
    element('span', 'profile-count', `Cars ${info.carsOwned}/${info.carsTotal}`),
    element('span', 'profile-count', `Tracks ${info.tracksOpen}/${info.tracksTotal}`),
  );
  return strip;
}

function modeTile(
  name: string,
  description: string,
  note: string,
  art: string,
  tone: string,
  onClick: () => void,
): HTMLButtonElement {
  const tile = element('button', 'mode-tile ' + tone);
  tile.type = 'button';
  tile.onclick = onClick;
  const body = element('span', 'mode-body');
  body.append(
    element('span', 'mode-name', name),
    element('span', 'mode-desc', description),
    element('span', 'mode-note', note),
  );
  tile.append(drawing('mode-art', art), body);
  return tile;
}

export function buildTitle(info: TitleInfo, actions: TitleActions): HTMLElement[] {
  const top = element('div', 'title-top');
  const corner = element('div', 'corner-buttons');
  corner.append(
    ...(actions.debug ? [iconButton('Debug', DEBUG_ICON, actions.debug)] : []),
    iconButton(
      info.muted ? 'Sound off' : 'Sound on',
      info.muted ? SOUND_OFF_ICON : SOUND_ON_ICON,
      actions.toggleSound,
    ),
    iconButton('Settings', SETTINGS_ICON, actions.settings),
  );
  top.append(profileStrip(info), corner);

  const logo = element('h1', 'logo');
  logo.append(
    element('span', 'logo-badge', 'Flat Out'),
    element('span', 'logo-ribbon', 'Slot Racing'),
  );
  const logoBox = element('div', 'logo-box');
  logoBox.append(logo);

  const tiles = element('div', 'mode-tiles');
  tiles.append(
    modeTile(
      'Quick race',
      'Pick a track and race a rival or a friend.',
      info.quickRaceNote,
      FLAGS_ART,
      'red',
      actions.quickRace,
    ),
    modeTile(
      'Cups',
      'Three races against the same three drivers. Most points wins.',
      info.cupsNote,
      CUP_ART,
      'green',
      actions.cups,
    ),
    modeTile(
      'Time trial',
      'One slot, no rival. Beat the medal times.',
      info.timeTrialNote,
      STOPWATCH_ART,
      'blue',
      actions.timeTrial,
    ),
    modeTile(
      'Garage',
      'Buy cars, paint them, test drive.',
      info.garageNote,
      GARAGE_ART,
      'yellow',
      actions.garage,
    ),
  );
  return [top, logoBox, tiles];
}
