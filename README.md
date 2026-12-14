# Flat Out Slot Racing

A one-button 3D slot-car racer for browser and mobile, built with TypeScript, Vite and three.js.
Hold to accelerate, let go before corners. Carry too much speed and the car flies off the track.

- Game spec: [`docs/game-spec.md`](docs/game-spec.md)
- Current milestone: [`docs/handoff-m0.md`](docs/handoff-m0.md), with notes on the port in
  [`docs/m0-port-notes.md`](docs/m0-port-notes.md)
- Original single-file demo, kept for comparison: [`reference/demo.html`](reference/demo.html)
- Conventions for working in this repo: [`CLAUDE.md`](CLAUDE.md)

## Running

Requires Node 22.12 or newer.

```bash
npm install
```

```bash
npm run dev
```

Then open the URL Vite prints (usually http://localhost:5173).

**Controls:** hold anywhere on screen, or hold Space, W or Up, to accelerate. C changes camera,
M mutes, R restarts.

## Testing and checks

| Command             | What it does                                                |
| ------------------- | ----------------------------------------------------------- |
| `npm run typecheck` | `tsc --noEmit` over the source and tests                    |
| `npm run lint`      | ESLint, then Prettier in check mode                         |
| `npm run format`    | Prettier, rewriting files                                   |
| `npm test`          | Vitest: spline, lanes, physics, determinism, sim purity     |
| `npm run test:e2e`  | Playwright smoke test against a production build (Chromium) |

The unit tests run in Node in well under a second. `race.test.ts` pins three laps of lap times with
an inline snapshot: if you change tuning or track geometry on purpose, update the snapshot with
`npx vitest run -u` and explain why in the commit.

The smoke test needs Playwright's Chromium (`npx playwright install chromium`). It runs WebGL in
software with `--use-gl=swiftshader`.

## Building

```bash
npm run build
```

This typechecks, then writes a static site to `dist/`. `npm run preview` serves it locally. The
build uses relative paths, so `dist/` can be hosted from any folder.

## How the code is organized

```
src/
  main.ts        boot: wires the race, renderer, UI, input and audio together
  loop.ts        fixed 120 Hz simulation step, one render per animation frame
  sim/           pure, deterministic game logic: no three.js, DOM, audio, Math.random or clocks
  render/        three.js scene, track mesh, scenery, car models, particles, cameras
  ui/            HUD, intro card, buttons, input, styles
  audio/         motor whine and crash sound
tests/           Vitest unit tests, and e2e/ for the Playwright smoke test
```

The simulation takes one input per step (is the player's throttle held?) and a seed, and returns
events (`raceStart`, `deslot`, `respawn`, `lapComplete`, `newBest`) that the HUD, audio and
particles react to. Rendering only reads sim state. Every physics and AI constant is in
`src/sim/tuning.ts` with its unit.

CI (`.github/workflows/ci.yml`) runs typecheck, lint, unit tests and the build on every push and
pull request, then the e2e smoke test.
