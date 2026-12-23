// How finely the scenery is being built (see Detail in graphics.ts).
// buildWorld sets it before it builds, so the builders under it don't each
// pass it along. It stays the same for as long as the page is open: painted
// textures are kept between tracks, and changing graphics reloads the game.

import type { Detail } from './graphics';

let current: Detail = 'light';

export function setDetail(detail: Detail): void {
  current = detail;
}

/** The value for the detail being built. */
export function byDetail<T>(full: T, light: T): T {
  return current === 'full' ? full : light;
}
