// Throttle input from pointer, touch and keyboard, plus the C, M, R, G and
// Esc keys. The throttle is on while any pointer is held anywhere except a UI
// button or the garage panel, or while Space, W or Up is held; all of these
// work together.
//
// Each quirk below fixes a real bug; keep them:
// - preventDefault() on pointerdown for touch only (blocks zoom), never for
//   mouse, and window.focus(), so a mouse click doesn't steal keyboard focus.
// - preventDefault() on keyup of throttle keys.
// - All held inputs clear when the window loses focus.
// - The context menu is blocked (long-press on mobile, right-click on desktop).
// UI buttons blur themselves after a mouse click (see buttons.ts).

const THROTTLE_KEYS = ['Space', 'ArrowUp', 'KeyW'];

export interface InputActions {
  /** Any throttle press. Browsers only allow audio to start from one. */
  press(): void;
  cycleCamera(): void;
  toggleSound(): void;
  restart(): void;
  /** G: open or close the garage. */
  toggleGarage(): void;
  /** Esc: close whatever overlay is open. */
  back(): void;
}

export interface Input {
  /** Whether the throttle is held right now (for the GO button and the motor sound). */
  isThrottleHeld(): boolean;
  /**
   * Throttle for one simulation step: held now, or pressed since the last
   * step, so even a tap shorter than one step reaches the sim.
   */
  takeThrottleForStep(): boolean;
  /** Forgets every held input. */
  clear(): void;
}

export function createInput(actions: InputActions): Input {
  const pointers = new Set<number>();
  let keyHeld = false;
  let pressedSinceStep = false;

  const isThrottleHeld = () => pointers.size > 0 || keyHeld;
  const clear = () => {
    pointers.clear();
    keyHeld = false;
    pressedSinceStep = false;
  };
  const press = () => {
    pressedSinceStep = true;
    actions.press();
  };

  addEventListener(
    'pointerdown',
    (e) => {
      if (e.target instanceof Element && e.target.closest('.ui-btn, .garage, .results')) return;
      if (e.pointerType !== 'mouse') e.preventDefault();
      try {
        window.focus();
      } catch {
        // Some embedded contexts refuse focus; the game still works.
      }
      pointers.add(e.pointerId);
      press();
    },
    { passive: false },
  );
  const release = (e: PointerEvent) => pointers.delete(e.pointerId);
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  addEventListener('blur', clear);
  addEventListener('contextmenu', (e) => e.preventDefault());

  addEventListener('keydown', (e) => {
    if (THROTTLE_KEYS.includes(e.code)) {
      e.preventDefault();
      if (!e.repeat) {
        keyHeld = true;
        press();
      }
    } else if (e.code === 'KeyC') actions.cycleCamera();
    else if (e.code === 'KeyM') actions.toggleSound();
    else if (e.code === 'KeyR') actions.restart();
    else if (e.code === 'KeyG') actions.toggleGarage();
    else if (e.code === 'Escape') actions.back();
  });
  addEventListener('keyup', (e) => {
    if (THROTTLE_KEYS.includes(e.code)) {
      e.preventDefault();
      keyHeld = false;
    }
  });

  return {
    isThrottleHeld,
    takeThrottleForStep() {
      const on = isThrottleHeld() || pressedSinceStep;
      pressedSinceStep = false;
      return on;
    },
    clear,
  };
}
