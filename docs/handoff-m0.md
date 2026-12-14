# Handoff: M0, port the demo

**Goal:** rebuild the single-file demo (`reference/demo.html`) as a TypeScript + Vite project, organized the way the game spec describes, that plays and looks the same as the demo. No new features. This milestone gives every later change a clean, tested base.

Read these first:

- `reference/demo.html`: the working demo. It is the source of truth for behavior, tuning and look in this milestone. Open it in a browser and play it before you start.
- `docs/game-spec.md`: the full game spec, exported from the project's Claude Doc. Only the Overview, Core mechanics and Technical architecture sections matter for M0. The rest explains where the code is heading, so don't build anything that blocks it.
- `CLAUDE.md`: standing rules for working in this repo.

## Definition of done

1. `npm run dev` shows the same game as `reference/demo.html`: the same track, cars, scenery, HUD, intro card, cameras, sounds and feel. Side by side, a player should not be able to tell them apart.
2. `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` all pass, locally and in GitHub Actions.
3. The simulation (`src/sim/`) has no three.js or DOM imports, no `Math.random`, no clocks, and is covered by the tests listed below, including a pinned deterministic lap-time test.
4. The code is readable by someone who has never seen the demo: small files with one job each, descriptive names, units on every physics constant, and a short header comment per file.
5. `README.md` explains how to run, test and build, and links to `docs/game-spec.md`.

## Out of scope for M0

Do not add these, even if they seem small. Each has its own milestone in the spec.

- JSON data files for cars or tracks (M1 and M2). Keep the demo car's tuning and the demo track's points in TypeScript for now.
- New cars, tracks, menus, garage, test track, start lights, save data, upgrades or multiplayer.
- Upgrading three.js or "fixing" anything about how the demo looks or feels. If you find a real bug, note it in the PR description instead of changing behavior.

## Stack and tooling

| Piece | Use | Notes |
| --- | --- | --- |
| Build | Vite, TypeScript (`strict: true`) | Vanilla TS, no UI framework |
| 3D | `three@0.149.0` exactly, `@types/three@0.149.0` | The demo's version. Newer versions changed color management and light units, which would change the look. Upgrading is a later, separate task |
| Tests | Vitest for `src/sim/` and geometry; Playwright for one smoke test | Headless Chromium needs `--use-gl=swiftshader --enable-unsafe-swiftshader` for WebGL |
| Lint and format | ESLint (typescript-eslint) and Prettier | Ban `Math.random` and `three` imports inside `src/sim/` with `no-restricted-properties` and `no-restricted-imports` |
| CI | GitHub Actions: install, typecheck, lint, unit tests, build | Put the Playwright smoke test in CI too if it runs reliably |
| Font | Fredoka from Google Fonts, linked in `index.html` | Same as the demo |

npm scripts: `dev`, `build`, `preview`, `typecheck`, `lint`, `format`, `test`, `test:e2e`.

## Repo layout for M0

This follows the spec's layout. Folders the spec lists that M0 doesn't need yet (`data/`, `save/`, `tools/`) are created by the milestone that first uses them.

```
flat-out/
  CLAUDE.md
  README.md
  index.html              page shell: canvas host, HUD markup, intro card, font link
  package.json  tsconfig.json  vite.config.ts  eslint.config.js  .prettierrc
  .github/workflows/ci.yml
  docs/game-spec.md  docs/handoff-m0.md
  reference/demo.html     the original demo, kept for comparison (not built)
  src/
    main.ts               boot: create the race, renderer, UI, input and audio, start the loop
    loop.ts               fixed-step loop: 120 Hz simulation, one render per frame
    sim/
      tuning.ts           every physics and AI constant, with units and a one-line meaning
      rng.ts              small seeded random generator (for example mulberry32)
      vec.ts              the few 2D helpers the sim needs ({ x, z } points)
      spline.ts           closed centripetal Catmull-Rom curve and even arc-length sampling
      demoTrack.ts        the demo circuit's control points and scale (moves to JSON in M2)
      lane.ts             lane geometry: offset points, cumulative length, heading, curvature, sample(s)
      car.ts              CarState type and createCar()
      physics.ts          throttle ramp, acceleration, cornering load, slip, deslot, tumble, respawn
      ai.ts               rival speed profile and throttle decision, per-lap skill
      timing.ts           race clock, laps, best and last lap, deslot count
      race.ts             owns both cars, steps the whole race, emits events
    render/
      scene.ts            renderer, lights, sky, fog, ground, resize
      trackMesh.ts        border, curbs, surface, braids, slots, start checkers, gantry
      scenery/
        trees.ts  hayBales.ts  grandstand.ts
      carModels/
        demoCar.ts        the demo car model and its race-number decal
      particles.ts        crash dust puffs
      camera.ts           follow, chase and table cameras
    ui/
      styles.css          all HUD and intro styles from the demo
      hud.ts              lap card, speed, corner-load meter, toasts, GO button state
      intro.ts            start overlay
      buttons.ts          restart, camera and sound buttons
      input.ts            throttle from pointer, touch and keyboard
    audio/
      motor.ts            engine whine following speed and throttle
      sfx.ts              crash sound
  tests/
    spline.test.ts  lane.test.ts  physics.test.ts  race.test.ts  architecture.test.ts
    e2e/smoke.spec.ts
```

You may add a small file where it clearly helps readability. Keep the top-level folders and the sim/render split.

## Architecture rules

- **Sim is pure.** `src/sim/` takes inputs (throttle on or off per car, a seed) and produces state. It never touches three.js, the DOM, audio, `Date` or `performance`. Randomness comes from the seeded generator in `rng.ts`.
- **Events out, not callbacks in.** Each `race.step()` returns or collects events (`deslot`, `respawn`, `lapComplete`, `newBest`). The HUD, audio and particles react to those events. The sim never calls UI code.
- **Render reads, never writes.** Each frame, render code reads car and race state and positions meshes. It never changes sim state.
- **One race object.** `createRace({ seed })` builds the lanes, the player car (lane 0), the rival car (lane 1), timing and the rival's speed profile. `main.ts` wires everything together and owns nothing else.
- **Determinism.** The same seed and the same per-step throttle inputs must always give exactly the same lap times. This is what later makes ghosts, replays and online multiplayer cheap, so protect it.

## Behavior to preserve

All values below are in the demo. Move them into `tuning.ts` (physics and AI) or a constants block at the top of the relevant render or UI file, with names and units. The demo's code is terse (`P`, `AI`, `k`, `C`, `NC`): use descriptive names in the port.

**Track geometry**

- Control points: the demo's `RAW` array, scaled by `SC = 1.35`, joined by a closed centripetal Catmull-Rom spline and resampled to `N = 1600` points evenly spaced by arc length. Implement the spline yourself in `sim/spline.ts` (port the math from three.js's `CatmullRomCurve3`), because the sim may not import three.js. Tiny numeric differences from three.js are fine. The tests below pin the result.
- Track width 4.8. Lane offsets +1.2 (player) and -1.2 (rival) along the left-hand normal.
- Per lane: heading from neighboring points, curvature = change in heading ÷ distance, smoothed with a ±20-sample moving average, then capped at 1/RMIN (RMIN = 5.2) for the physics. Curbs and hay bales use the centerline's smoothed but uncapped curvature (the demo's `makeLane(0, false)`), so keep that variant.
- Expected results: player lane about 257 units long, rival lane about 272, tightest raw radius about 6.8 in the player lane and 7.7 in the rival lane.

**Car physics (fixed 120 Hz step)**

- Throttle ramp: up 4 per second, down 12 per second, clamped 0 to 1.
- Acceleration: `ACC × throttle × (1 − v / VMAX) − (1 − throttle) × (BR + BRK × v)`, speed clamped at 0. VMAX 34, ACC 30, BR 9, BRK 0.45.
- Corner load: `v² × |curvature| ÷ GRIP`, GRIP 22. Above 1, slip grows by `(load − 1) × 4` per second; at or below 1 it heals at 2 per second. Slip above 0.42 = deslot.
- Visual tail-out: target yaw = sign(curvature) × (clamp((load − 0.6) ÷ 0.5, 0, 1) × 0.32 + slip × 0.9), eased toward it at rate 12 per second. The car pivots on its front guide pin.
- Deslot: launch along the heading (0.75 × v) plus outward from the corner (0.4 × v) plus up (3 + 0.15 × v), random spin, then a gravity-28 tumble with bounces (vertical × −0.35, horizontal × 0.6, spin × 0.55). After 1.7 s, respawn at the same distance along the lane with speed, throttle and slip at 0, dropped in from about 1.6 units above.
- Laps count when distance passes the lane length. The race clock starts on the first throttle press.

**Rival AI**

- Speed profile per lane: safe speed `min(VMAX, sqrt(GRIP × 0.92 ÷ |curvature|))`, then a backward braking pass (two laps around) using the same braking formula.
- Throttle on when speed < profile × skill. Skill starts at 0.89 and is re-rolled to 0.86 to 0.92 each lap (seeded).
- Same physics as the player, including slip and deslot.

**Camera, render and UI**

- Cameras: Follow (back 13, up 11, look ahead 7, smoothing rate 4), Chase (6.5, 3.2, 5, rate 8), Table (whole-track fit). Heading smoothing 2.5 (5 for chase). FOV 55 in landscape, 68 in portrait, updated on resize.
- Scenery: seeded placement exactly as the demo (Park-Miller generator, seed 7), so trees, bales and the grandstand land in the same places.
- HUD: lap and current time, best and last lap, deslot count, rival lap, speed in mph (`v × 3.7`), corner-load meter (green below 0.8, yellow to 1.0, red above, shaking while slipping), toasts ("OFF!", "Back on!", lap time, "New best").
- Intro card ("Flat Out / Slot Racing") until the first throttle press. R restarts the race and shows the intro again.
- Audio starts on the first press (browser rule): sawtooth + square motor through a low-pass filter, pitch `50 + v × 7.5` Hz, louder on throttle, silent when stopped or off the track. Noise-burst crash sound. M or the sound button mutes.

**Input (these were bug fixes, keep them)**

- Throttle = any pointer held anywhere except a UI button, or Space, W or Up held. All inputs work together at all times.
- Call `preventDefault()` on pointerdown for touch only, never for mouse, and call `window.focus()`, so a mouse click doesn't steal keyboard focus from the game.
- After a mouse click on a UI button, blur it so Space doesn't press it again. Call `preventDefault()` on keyup for the throttle keys.
- Clear all held inputs on window blur. Block the context menu. `touch-action: none` and no text selection on the page.

## Tests to write

| File | Checks |
| --- | --- |
| `spline.test.ts` | The curve closes. Points are evenly spaced (within 1%). Sampling is stable. |
| `lane.test.ts` | Player lane ≈ 257 and rival lane ≈ 272 units (±1%). Tightest raw radius ≈ 6.8 and 7.7 (±10%). Capped curvature never exceeds 1/RMIN. `sample()` wraps correctly past the lap length. |
| `physics.test.ts` | The throttle ramp matches the rates. Full throttle on a straight approaches VMAX. Driving a constant-radius curve at 95% of the safe speed never deslots. 130% deslots within a second. Slip heals once back under the limit. |
| `race.test.ts` | Two runs with the same seed and a scripted controller give identical lap times. Pin 3 laps of times with an inline snapshot, so any change to feel shows up in review. A different seed changes only the random parts (crash spin, rival skill). |
| `architecture.test.ts` | No file in `src/sim/` imports `three` or touches `document`, `window`, `Math.random`, `Date` or `performance`. |
| `e2e/smoke.spec.ts` | The page loads with no console errors. Holding Space raises the speed shown in the HUD. Pressing C changes the camera label. |

For the scripted controller in `race.test.ts`, drive the player car with the rival's AI logic at a fixed skill, so the test doesn't depend on hand-written input timings.

## Suggested order of work

Commit after each step, with a clear message.

1. Scaffold: Vite + TypeScript, ESLint, Prettier, Vitest, Playwright, CI workflow, README skeleton. Copy the demo into `reference/`.
2. `sim/`: rng, vec, spline, demoTrack and lane, with `spline.test.ts` and `lane.test.ts` passing.
3. `sim/`: car, physics, ai, timing and race, with `physics.test.ts`, `race.test.ts` and `architecture.test.ts` passing.
4. `render/`: scene, track mesh, scenery, car model, particles and camera. Check it visually against `reference/demo.html`.
5. `ui/`, `input.ts` and `audio/`, then wire it all in `main.ts` and `loop.ts`.
6. Side-by-side check with the reference on desktop and a phone-sized window, the e2e smoke test, and README updates.

## When you finish

In the PR description, list anything that differs from the reference (even tiny numeric differences in lap length), anything in the demo that looked like a bug, and any decision you made that the spec doesn't cover.
