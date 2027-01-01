// The loading screen: a card with the logo and a car running along a slot. It
// is part of index.html, so it shows while the game itself still downloads,
// and it lifts once the first picture and the font are ready. It comes back
// while a race is built, which can hold a slow phone up for a moment.

import { byId } from './dom';
import { reportLink } from './reportProblem';

/** Once up for a race, it stays at least this long, so it never just flashes, ms. */
const MIN_SHOWN = 450;
/** Startup waits at most this long for the font, ms. */
const FONT_WAIT = 2000;
/** Input that must not reach the game behind it. */
const BLOCKED_EVENTS = ['keydown', 'pointerdown', 'click'] as const;

export interface Loading {
  /** Covers the screen, runs `build` once the cover is drawn, and lifts after the next frame. */
  during(label: string, build: () => void): void;
  /** Tells it a frame was drawn. Call after every one. */
  frameDrawn(): void;
}

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Done when the font is ready, failed, or has taken too long. */
function fontReady(): Promise<unknown> {
  const loaded = document.fonts.load('600 16px Fredoka').catch(() => undefined);
  return Promise.race([loaded, wait(FONT_WAIT)]);
}

export function createLoading(): Loading {
  const cover = byId('loading');
  const note = byId('loadingNote');
  const report = byId<HTMLAnchorElement>('loadingReport');
  /** Set while waiting for a frame of the new scene; holds what else must be done first. */
  let waitingFor: Promise<unknown> | null = fontReady();
  let up = true;

  for (const type of BLOCKED_EVENTS) {
    addEventListener(
      type,
      (e) => {
        if (up) e.stopImmediatePropagation();
      },
      { capture: true },
    );
  }

  // Without WebGL, say, the game stops here; better to say so than to load forever.
  const failed = () => {
    note.textContent = 'The game could not start. Try reloading the page.';
    report.href = reportLink();
    cover.classList.add('failed');
  };
  addEventListener('error', failed);

  function lift(): void {
    removeEventListener('error', failed);
    up = false;
    cover.classList.add('done');
  }

  return {
    during(label, build) {
      if (up) return;
      up = true;
      note.textContent = label;
      cover.classList.remove('done');
      const shown = wait(MIN_SHOWN);
      // Two frames: one to draw the cover, one to be sure it is on screen.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          try {
            build();
          } catch (error) {
            failed();
            throw error;
          }
          waitingFor = shown;
        }),
      );
    },
    frameDrawn() {
      if (!waitingFor) return;
      void waitingFor.then(lift);
      waitingFor = null;
    },
  };
}
