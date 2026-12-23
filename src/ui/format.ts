// Text formatting for the HUD.

import { PACE } from '../sim/tuning';

/** Lap time as m:ss.hh, or an en dash when there is no time yet. */
export function formatLapTime(seconds: number | null): string {
  if (seconds === null) return '–';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return minutes + ':' + (rest < 10 ? '0' : '') + rest.toFixed(2);
}

/** Display mph per simulation unit/s: a slower PACE doesn't make the cars' speeds sound slower. */
export const MPH_PER_UNIT_SPEED = 3.7 / PACE;

export function formatSpeed(unitsPerSecond: number): string {
  return Math.round(unitsPerSecond * MPH_PER_UNIT_SPEED) + ' mph';
}

/** A gap in seconds as +1.23 (behind) or −0.45 (ahead), or an en dash when there is none. */
export function formatGap(seconds: number | null): string {
  if (seconds === null) return '–';
  return (seconds < 0 ? '−' : '+') + Math.abs(seconds).toFixed(2);
}

/** 1st, 2nd, 3rd, 4th… */
export function formatPlace(place: number): string {
  const suffix = place === 1 ? 'st' : place === 2 ? 'nd' : place === 3 ? 'rd' : 'th';
  return place + suffix;
}
