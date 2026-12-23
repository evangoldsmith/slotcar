// Reloads the page and comes back to the same menu screen. The graphics mode
// is fixed when the page loads, so changing it needs a fresh start.

export type ReopenScreen = 'settings' | 'debug';

const REOPEN_KEY = 'flatout.reopen';

export function reloadTo(screen: ReopenScreen): void {
  try {
    sessionStorage.setItem(REOPEN_KEY, screen);
  } catch {
    // Storage is unavailable; the reload lands on the title.
  }
  location.reload();
}

/** The screen the last reload asked for, once. */
export function takeReopenedScreen(): string | null {
  try {
    const screen = sessionStorage.getItem(REOPEN_KEY);
    sessionStorage.removeItem(REOPEN_KEY);
    return screen;
  } catch {
    return null;
  }
}
