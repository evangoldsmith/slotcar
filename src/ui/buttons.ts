// The pause and garage buttons in the top right, the camera and sound buttons
// on the pause card, and what the sound button shows.

import { byId } from './dom';

const SPEAKER = '<path d="M4 10v4h4l5 4V6L8 10z"/>';
const SOUND_ON_ICON = SPEAKER + '<path d="M16.5 8.5a5 5 0 0 1 0 7"/>';
const SOUND_OFF_ICON = SPEAKER + '<path d="m17 9 5 6m0-6-5 6"/>';

export interface ButtonActions {
  openMenu(): void;
  openGarage(): void;
  cycleCamera(): void;
  toggleSound(): void;
}

export interface Buttons {
  showMuted(muted: boolean): void;
}

export function createButtons(actions: ButtonActions): Buttons {
  // After a mouse click, drop focus so Space never "presses" the button again.
  // (A keyboard click has detail 0 and keeps focus.)
  for (const button of document.querySelectorAll<HTMLButtonElement>('.ui-btn, .pause-option')) {
    button.addEventListener('click', (e) => {
      if (e.detail) button.blur();
    });
  }
  byId('bMenu').onclick = actions.openMenu;
  byId('bGarage').onclick = actions.openGarage;
  byId('bCam').onclick = actions.cycleCamera;
  byId('bSnd').onclick = actions.toggleSound;

  const soundIcon = document.getElementById('sndIcon');
  const soundName = byId('sndName');
  return {
    showMuted(muted) {
      if (soundIcon) soundIcon.innerHTML = muted ? SOUND_OFF_ICON : SOUND_ON_ICON;
      soundName.textContent = muted ? 'Off' : 'On';
    },
  };
}
