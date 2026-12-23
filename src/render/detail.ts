// How finely the scenery is built. 'full' is for Quality mode; 'light' is for
// phones: thinner grass and crowds and smaller textures. buildWorld sets it
// before it builds, so the builders under it don't each pass it along.

import type { ShadowMode } from './graphics';

export type Detail = 'full' | 'light';

let current: Detail = 'full';

/** Quality mode redraws its shadows live; anything else is a phone or an older machine. */
export const detailFor = (shadows: ShadowMode): Detail => (shadows === 'live' ? 'full' : 'light');

export function setDetail(detail: Detail): void {
  current = detail;
}

/** The value for the detail being built. */
export function byDetail<T>(full: T, light: T): T {
  return current === 'full' ? full : light;
}
