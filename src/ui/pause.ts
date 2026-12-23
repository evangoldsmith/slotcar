// The pause card: Esc or the home button during a race or drive opens it
// (and so does leaving the tab or locking the phone), with Resume, Restart
// and Menu. While it is open the race stands still.

import { byId } from './dom';

export interface PauseActions {
  resume(): void;
  restart(): void;
  openMenu(): void;
  /** Opens the debug menu; left out when the debug tools aren't available. */
  openDebug?(): void;
}

export interface Pause {
  show(): void;
  hide(): void;
  readonly isOpen: boolean;
}

export function createPause(actions: PauseActions): Pause {
  const panel = byId('pause');
  byId('pDebug').hidden = !actions.openDebug;
  for (const [id, action] of [
    ['pResume', actions.resume],
    ['pRestart', actions.restart],
    ['pMenu', actions.openMenu],
    ['pDebug', () => actions.openDebug?.()],
  ] as const) {
    const button = byId(id);
    button.addEventListener('click', (e) => {
      // After a mouse click, drop focus so Space never "presses" the button again.
      if (e.detail) button.blur();
      action();
    });
  }
  return {
    show() {
      panel.hidden = false;
    },
    hide() {
      panel.hidden = true;
    },
    get isOpen() {
      return !panel.hidden;
    },
  };
}
