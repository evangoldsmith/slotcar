// Throttle input from pointer, touch and keyboard, plus the C, M, R, G and
// Esc keys. The throttle is on while any pointer is held anywhere except a UI
// button or a menu panel, or while Space, W or Up is held; all of these work
// together. In two-player mode there are two throttles: player 1 has W (and
// Space) and the left half of the screen, player 2 has the arrow keys and the
// right half. With four players the keys are W, V, P and Up, and the screen is
// split into four columns.
//
// Each quirk below fixes a real bug; keep them:
// - preventDefault() on pointerdown for touch only (blocks zoom), never for
//   mouse, and window.focus(), so a mouse click doesn't steal keyboard focus.
// - preventDefault() on keyup of throttle keys.
// - All held inputs clear when the window loses focus.
// - The context menu is blocked (long-press on mobile, right-click on desktop).
// UI buttons blur themselves after a mouse click (see buttons.ts).

const THROTTLE_KEYS = ['Space', 'ArrowUp', 'KeyW'];
/** Two-player mode: each player's throttle keys. */
const PLAYER_ONE_KEYS = ['KeyW', 'Space'];
const PLAYER_TWO_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

/** Four-player mode: one key each, spread along the keyboard. */
export const FOUR_PLAYER_KEYS = ['KeyW', 'KeyV', 'KeyP', 'ArrowUp'] as const;

/** Which throttle: 0 for player 1 (and single player), 1 for player 2, and so on. */
export type Seat = 0 | 1 | 2 | 3;
/** How many people share the controls. */
export type PlayerCount = 1 | 2 | 4;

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
  /** Whether a throttle is held right now (for the GO button and the motor sound). */
  isThrottleHeld(seat?: Seat): boolean;
  /**
   * Throttle for one simulation step: held now, or pressed since the last
   * step, so even a tap shorter than one step reaches the sim.
   */
  takeThrottleForStep(seat?: Seat): boolean;
  /** Splits the throttle between this many players. */
  setPlayers(count: PlayerCount): void;
  /** Forgets every held input. */
  clear(): void;
}

export function createInput(actions: InputActions): Input {
  /** Held pointers and keys, with the seat each one drives. */
  const pointers = new Map<number, Seat>();
  const keys = new Map<string, Seat>();
  const pressedSinceStep = [false, false, false, false];
  let players: PlayerCount = 1;

  const isThrottleHeld = (seat: Seat = 0) =>
    [...pointers.values(), ...keys.values()].some((s) => s === seat);
  const clear = () => {
    pointers.clear();
    keys.clear();
    pressedSinceStep.fill(false);
  };
  const press = (seat: Seat) => {
    pressedSinceStep[seat] = true;
    actions.press();
  };
  /** The seat a throttle key drives, or null if it is not a throttle key in this mode. */
  const seatForKey = (code: string): Seat | null => {
    if (players === 1) return THROTTLE_KEYS.includes(code) ? 0 : null;
    if (players === 4) {
      const seat = FOUR_PLAYER_KEYS.findIndex((key) => key === code);
      return seat < 0 ? null : (seat as Seat);
    }
    if (PLAYER_ONE_KEYS.includes(code)) return 0;
    if (PLAYER_TWO_KEYS.includes(code)) return 1;
    return null;
  };

  addEventListener(
    'pointerdown',
    (e) => {
      if (e.target instanceof Element && e.target.closest('.ui-btn, .garage, .results, .menu')) {
        return;
      }
      if (e.pointerType !== 'mouse') e.preventDefault();
      try {
        window.focus();
      } catch {
        // Some embedded contexts refuse focus; the game still works.
      }
      const column = Math.floor((e.clientX / innerWidth) * players);
      const seat = Math.max(0, Math.min(players - 1, column)) as Seat;
      pointers.set(e.pointerId, seat);
      press(seat);
    },
    { passive: false },
  );
  const release = (e: PointerEvent) => pointers.delete(e.pointerId);
  addEventListener('pointerup', release);
  addEventListener('pointercancel', release);
  addEventListener('blur', clear);
  addEventListener('contextmenu', (e) => e.preventDefault());

  addEventListener('keydown', (e) => {
    const seat = seatForKey(e.code);
    if (seat !== null) {
      e.preventDefault();
      if (!e.repeat) {
        keys.set(e.code, seat);
        press(seat);
      }
    } else if (e.code === 'KeyC') actions.cycleCamera();
    else if (e.code === 'KeyM') actions.toggleSound();
    else if (e.code === 'KeyR') actions.restart();
    else if (e.code === 'KeyG') actions.toggleGarage();
    else if (e.code === 'Escape') actions.back();
  });
  addEventListener('keyup', (e) => {
    if (keys.has(e.code) || seatForKey(e.code) !== null) {
      e.preventDefault();
      keys.delete(e.code);
    }
  });

  return {
    isThrottleHeld,
    takeThrottleForStep(seat: Seat = 0) {
      const on = isThrottleHeld(seat) || pressedSinceStep[seat];
      pressedSinceStep[seat] = false;
      return on;
    },
    setPlayers(count) {
      players = count;
      clear();
    },
    clear,
  };
}
