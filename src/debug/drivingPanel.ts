// The driving physics panel: sliders over the race that change how every car
// drives while you drive it, with a read-out of how far the car is sliding and
// how often you lift per lap. It folds away to a small button.

import type { CarState } from '../sim/car';
import { GAME_DRIVING, type DrivingValues } from '../sim/driving';
import { button, element } from '../ui/menuKit';
import {
  DRIVING_KNOBS,
  drivingText,
  fromSlider,
  knobText,
  SMOOTH_DRIVING,
  toSlider,
  type DrivingKnob,
} from './drivingKnobs';

/** How long the Copy button says it worked, ms. */
const COPIED_MS = 1500;
/** Screens where the panel starts folded away. */
const SMALL_SCREEN = '(max-width: 600px), (max-height: 500px)';

export interface DrivingPanelDeps {
  /** The values that differ from the game's; the panel edits them in place. */
  values: Partial<DrivingValues>;
  /** A value changed: save and apply it. */
  changed(): void;
  restart(): void;
}

export interface DrivingPanel {
  /** Shows or hides the panel. */
  setShown(shown: boolean): void;
  /** Call once per race step with the player's car and throttle, to count the lifts. */
  step(player: CarState, throttle: boolean): void;
  /** Writes the read-out; call once per frame. */
  frame(canRestart: boolean): void;
}

export function createDrivingPanel({ values, changed, restart }: DrivingPanelDeps): DrivingPanel {
  const root = element('div', 'debug-driving');
  // The whole screen is the gas pedal; a press in here must not reach it.
  root.addEventListener('pointerdown', (e) => e.stopPropagation());
  /** Writes every slider again after a preset. */
  const rows: (() => void)[] = [];

  // ---- the read-out ----
  const slide = element('div', 'driving-slide');
  const slideFill = element('i');
  slide.append(slideFill);
  const lifts = element('span', 'driving-lifts');
  let driven: CarState | null = null;
  let wasOn = false;
  let lap = 0;
  let liftsThisLap = 0;
  let liftsLastLap: number | null = null;

  /** One slider with its name, value (press it to go back to the game's) and hint. */
  function row({ key, name, hint, min, max, step }: DrivingKnob): HTMLElement {
    const box = element('div', 'driving-row');
    const slider = element('input');
    slider.type = 'range';
    slider.min = String(min);
    slider.max = String(max);
    slider.step = String(step);
    slider.setAttribute('aria-label', name);
    const value = button('', 'driving-value', () => {
      values[key] = undefined;
      write();
      changed();
    });
    value.title = "Back to the game's value";
    function write(): void {
      const now = values[key] ?? GAME_DRIVING[key];
      slider.value = String(toSlider(key, now));
      value.textContent = knobText(key, now);
      box.classList.toggle('is-changed', now !== GAME_DRIVING[key]);
    }
    slider.addEventListener('input', () => {
      const next = fromSlider(key, Number(slider.value));
      values[key] = next === GAME_DRIVING[key] ? undefined : next;
      write();
      changed();
    });
    // Let go of the slider, so the arrow keys go back to driving.
    slider.addEventListener('pointerup', () => slider.blur());
    const heading = element('div', 'driving-name');
    heading.append(element('span', '', name), value);
    box.append(heading, slider, element('small', '', hint));
    rows.push(write);
    write();
    return box;
  }

  /** Replaces every value with a preset's. */
  function preset(next: Partial<DrivingValues>): void {
    for (const { key } of DRIVING_KNOBS.flatMap(({ knobs }) => knobs)) values[key] = next[key];
    for (const write of rows) write();
    changed();
  }

  async function copyValues(): Promise<void> {
    const text = drivingText(values);
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent = 'Copied';
      setTimeout(() => (copy.textContent = 'Copy'), COPIED_MS);
    } catch {
      // No clipboard, e.g. on a phone over plain http: show the text to copy by hand.
      prompt('Copy these values', text);
    }
  }
  const copy = button('Copy', 'driving-btn', () => void copyValues());
  const restartButton = button('Restart', 'driving-btn', restart);
  const buttons = element('div', 'driving-buttons');
  buttons.append(
    button('Game', 'driving-btn', () => preset({})),
    button('Smooth', 'driving-btn', () => preset(SMOOTH_DRIVING)),
    copy,
    restartButton,
  );

  const list = element('div', 'driving-list');
  for (const { title, knobs } of DRIVING_KNOBS) {
    list.append(element('h4', '', title), ...knobs.map(row));
  }

  const fold = button('', 'driving-fold', () => setOpen(!root.classList.contains('is-open')));
  function setOpen(open: boolean): void {
    root.classList.toggle('is-open', open);
    fold.textContent = open ? 'Physics ▴' : 'Physics ▾';
    fold.setAttribute('aria-expanded', String(open));
  }
  // It would hide most of a phone's screen.
  setOpen(!matchMedia(SMALL_SCREEN).matches);
  root.append(fold, slide, lifts, buttons, list);
  // After a mouse click, drop focus so Space never "presses" a button again.
  root.addEventListener('click', (e) => {
    if (e.detail && e.target instanceof HTMLButtonElement) e.target.blur();
  });

  return {
    setShown(shown) {
      if (shown === root.isConnected) return;
      if (shown) document.body.append(root);
      else root.remove();
    },
    step(player, throttle) {
      if (player !== driven || player.laps !== lap) {
        // A lap done, or a new race.
        liftsLastLap = player === driven ? liftsThisLap : null;
        driven = player;
        lap = player.laps;
        liftsThisLap = 0;
      }
      if (wasOn && !throttle && player.speed > 0 && player.mode === 'slotted') liftsThisLap++;
      wasOn = throttle;
    },
    frame(canRestart) {
      if (!root.isConnected || !driven) return;
      const share = Math.min(1, driven.slip / driven.definition.physics.slipLimit);
      slideFill.style.width = `${Math.round(share * 100)}%`;
      const text = `Lifts: ${liftsThisLap} this lap, ${liftsLastLap ?? '–'} last lap`;
      if (lifts.textContent !== text) lifts.textContent = text;
      restartButton.disabled = !canRestart;
    },
  };
}
