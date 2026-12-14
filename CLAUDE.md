# Flat Out Slot Racing

A one-button 3D slot-car racer for browser and mobile, built with TypeScript, Vite and three.js. Hold to accelerate, let go before corners. Carry too much speed and the car flies off the track.

- Game spec: `docs/game-spec.md`, exported from the project's Claude Doc (the Claude Doc is the source of truth).
- Current task: see the latest `docs/handoff-*.md`.
- Original demo: `reference/demo.html`. Don't edit it; it is the reference for how the game should feel.

## Commands

```
npm run dev         # local dev server
npm run build       # production build
npm run typecheck   # tsc --noEmit
npm run lint        # eslint
npm run format      # prettier --write
npm test            # vitest (sim, geometry, determinism)
npm run test:e2e    # playwright smoke test
```

Run `typecheck`, `lint` and `test` before every commit.

## Architecture rules

- `src/sim/` is pure game logic: no three.js, no DOM, no audio, no `Math.random`, no `Date` or `performance`. Randomness comes from the seeded generator in `src/sim/rng.ts`. A test enforces this.
- The sim is deterministic: the same seed and the same throttle inputs give exactly the same race. Ghosts, replays and future online multiplayer depend on this.
- The sim runs at a fixed 120 Hz step. Rendering happens once per frame and only reads sim state.
- The sim reports what happened through events (deslot, respawn, lap complete). UI, audio and effects react to events; the sim never calls them.
- Throttle (on or off per car) is the only input that changes a race.

## Code style

- Write for a human reader: small files with one job, descriptive names (`player`, `rival`, `curvature`, not `P`, `AI`, `k`), and a short comment at the top of each file saying what it is for.
- Every physics or AI constant lives in `src/sim/tuning.ts` with its unit and a one-line meaning. No magic numbers in logic.
- Use TypeScript strict mode. No `any`. Export types for shared state (`CarState`, `LaneSample`, `RaceEvent`).
- Prefer plain functions and data over classes, except where three.js objects need a lifetime.

## Things not to change without asking

- Tuning values and track geometry. They set the game's feel, and the pinned lap-time test will fail on purpose. If a change is intended, update the snapshot and explain why in the commit.
- The three.js version (pinned at 0.149.0 to match the demo's look).
- The input handling quirks in `src/ui/input.ts` (mouse focus, button blur, touch `preventDefault`). Each one fixes a real bug.
