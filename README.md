# Flat Out Slot Racing

<img width="1600" height="900" alt="image" src="https://github.com/user-attachments/assets/34f84e01-6204-4829-b355-6fa351a5ab7d" />

A one-button 3D slot-car racer for browser and mobile, built with TypeScript, Vite and three.js.
Hold to accelerate, let go before corners. Carry too much speed and the car flies off the track.

- Game spec: [`docs/game-spec.md`](docs/game-spec.md)
- Milestones so far: M0, the port ([`docs/handoff-m0.md`](docs/handoff-m0.md),
  [`docs/m0-port-notes.md`](docs/m0-port-notes.md)), and M1, cars and garage
  ([`docs/m1-notes.md`](docs/m1-notes.md))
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

The game opens on a title menu: **Quick race** (one player against the AI, or two players on one
screen; pick a car and color each), **Garage** and **Settings** (sound, starting camera, reset saved
data).

**Controls:** hold anywhere on screen, or hold Space, W or Up, to accelerate. C changes camera,
M mutes (both are also on the pause card), R restarts, G opens the garage (pick a car and paint, then race or try it on the test
track). Escape closes the garage, steps back in the menus, or leaves a race for the title.

**Two players:** player 1 holds W (or Space, or the left half of the screen), player 2 holds an
arrow key (or the right half). Either one taps to start the lights. C switches between split screen
(side by side, or top and bottom on a tall window) and the table view.

## Testing and checks

| Command                   | What it does                                                                        |
| ------------------------- | ----------------------------------------------------------------------------------- |
| `npm run typecheck`       | `tsc --noEmit` over the source and tests                                            |
| `npm run lint`            | ESLint, then Prettier in check mode                                                 |
| `npm run format`          | Prettier, rewriting files                                                           |
| `npm test`                | Vitest: spline, lanes, physics, determinism, sim purity                             |
| `npm run test:e2e`        | Playwright smoke test against a production build (Chromium)                         |
| `npm run validate-tracks` | Checks every `data/tracks/*.json`: lane balance, corners, bridge, clearances, props |
| `npm run balance`         | What each car stat is worth, and every car's rating and class                       |
| `npm run difficulty`      | How fast each rival is; can also set the difficulty                                 |
| `npm run catchup`         | What cup catch-up does to the results                                               |
| `npm run track-pictures`  | Retakes the menu pictures of the tracks and the link preview image                  |

How to change speed, difficulty, medals and crashes: [`docs/tuning-guide.md`](docs/tuning-guide.md).

The unit tests run in Node in well under a second. `race.test.ts` pins three laps of lap times with
an inline snapshot: if you change tuning or track geometry on purpose, update the snapshot with
`npx vitest run -u` and explain why in the commit. `startLights.test.ts` pins a three-lap Pinewood
race from the start lights in the same way.

Races run on Pinewood Park by default. `?track=demo-circuit` picks the demo circuit and `?laps=1`
(1 to 10) shortens a race, which is handy for testing the results card. The dev server also has a
debug menu (the bug button on the title); on the live site it needs `?testing`. See
`docs/performance-notes.md`.

The smoke test needs Playwright's Chromium (`npx playwright install chromium`). It runs WebGL in
software with `--use-gl=swiftshader`.

## Building

```bash
npm run build
```

This typechecks, then writes a static site to `dist/`. `npm run preview` serves it locally. The
build uses relative paths, so `dist/` can be hosted from any folder.

Every push to `main` runs all the checks, publishes the game to GitHub Pages and makes a GitHub
release with the next version number (`.github/workflows/deploy.yml`). `docs/releasing.md` explains
the version numbers and how to undo a bad release. It needs **Settings → Pages → Source: GitHub
Actions** once.

## How the code is organized

```
data/cars/        one JSON file per car: name, 1-10 stats, unlock, default paint
data/tracks/      one JSON file per track: path, crossover, scenery (checked by validate-tracks)
tools/            validate-track.ts, run by `npm run validate-tracks`
src/
  main.ts         boot: shared renderer, HUD, input, audio and garage; starts and swaps sessions
  loop.ts         fixed 120 Hz simulation step, one render per animation frame
  modes/          a session (race or test drive) on one track, and the test track's ghost
  sim/            pure, deterministic game logic: no three.js, DOM, audio, Math.random or clocks
    tracks/       track definitions (Pinewood Park from JSON, the demo circuit)
  render/         renderer, track mesh, cameras, particles, the garage's workbench (`workbench/`), the cup's turntable
    carModels/    one low-poly model per car, built from shared parts
    environments/ the demo's park, and Pinewood's woods, sky and horizon
  ui/             HUD, intro, the garage (`garage/`), paints, buttons, input, styles
  audio/          motor whine and crash sound
tests/            Vitest unit tests, and e2e/ for the Playwright smoke test
```

The simulation takes one input per step (is the player's throttle held?) and a seed, and returns
events (`startLight`, `jumpStart`, `raceStart`, `deslot`, `respawn`, `lapComplete`, `newBest`,
`finish`, `raceOver`) that the HUD, audio, particles and results card react to. Rendering only reads sim state. Every physics and AI constant is in
`src/sim/tuning.ts` with its unit.

CI (`.github/workflows/ci.yml`) runs typecheck, lint, unit tests, validate-tracks and the build on every push and
pull request, then the e2e smoke test.
