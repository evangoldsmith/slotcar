// Text formatting for the HUD.

/** Lap time as m:ss.hh, or an en dash when there is no time yet. */
export function formatLapTime(seconds: number | null): string {
  if (seconds === null) return '–';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return minutes + ':' + (rest < 10 ? '0' : '') + rest.toFixed(2);
}

/** Display mph per simulation unit/s. */
export const MPH_PER_UNIT_SPEED = 3.7;

export function formatSpeed(unitsPerSecond: number): string {
  return Math.round(unitsPerSecond * MPH_PER_UNIT_SPEED) + ' mph';
}
