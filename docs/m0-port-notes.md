# M0 port notes

What differs from `reference/demo.html`, what looked like a bug in the demo, and the decisions the
spec and handoff didn't cover. The handoff asked for these in a PR description; this work went
straight to `main`, so they are recorded here instead.

## How it was checked

- **Geometry:** `src/sim/spline.ts` reproduces three.js's `CatmullRomCurve3` + `getSpacedPoints`
  bit for bit when given three.js's 200-piece arc-length table (`tests/spline.test.ts` checks
  this against three.js itself).
- **Feel:** the demo's own physics and AI code was run headless against three.js geometry, with
  the player driven by the AI logic at skill 0.95, and compared with the port (see the lap times
  below).
- **Look:** the reference and the port were screenshotted side by side in headless Chromium at
  1100×700 and 390×780, in all three cameras and through a crash. With the camera settled, the
  table view differs only in the pulsing "Hold to start" text. The follow view differs by 1-pixel
  edges from the tiny start-line heading change described below.

## Differences from the reference

1. **Evenly spaced centerline.** The handoff asks for points evenly spaced by arc length (within
   1%). three.js's `getSpacedPoints` measures length over only 200 pieces, so the demo's 1600
   samples are actually up to 17% closer together or 12% further apart in places. The port
   measures over 16 pieces per sample (25,600), which spaces them within 0.003%. The curve is the
   same; only where the samples sit along it moves. Effects:
   - Lane lengths are unchanged to three decimals: 256.937 (player) and 272.016 to 272.017
     (rival).
   - The ±20-sample curvature smoothing now covers the same distance everywhere, so smoothed
     curvature shifts slightly. Scripted lap times move by 1 to 3 sim steps (0.008 to 0.025 s):

     | Lap times, s                    | Demo code | Port   |
     | ------------------------------- | --------- | ------ |
     | Player lane, skill 0.95, lap 1  | 13.350    | 13.367 |
     | Player lane, skill 0.95, lap 2  | 12.767    | 12.742 |
     | Player lane, skill 0.95, lap 3  | 12.750    | 12.775 |
     | Rival lane, skill 0.89, lap 1   | 14.183    | 14.200 |

   - Curb stripes, hay bales and the start-line heading move by fractions of a unit, which you
     can't see side by side.
2. **Float64 instead of Float32** for lane arrays and the AI speed profile. This makes no visible
   difference and removes a source of platform-dependent rounding.
3. **Seeded randomness.** Crash spin and the rival's per-lap skill come from seeded mulberry32
   streams (one each for the player's crashes, the rival's crashes and the rival's skill), not
   `Math.random`. `main.ts` picks a new seed for every race, so play still varies. Dust puffs and
   the crash noise are cosmetic and still use `Math.random`.
4. **Restart builds a fresh race.** R now resets the rival's skill to its starting 0.89. The demo
   kept whatever skill had last been rolled. Wheel rotation also resets. As in the demo, the camera
   heading, any dust puffs and an active toast carry over.
5. **Race start happens in the sim.** The clock starts on the first step where the player's
   throttle is on. The demo started it in the key or pointer handler. To make sure a press is never
   lost, input latches any press until the next sim step, so a tap shorter than one step (8 ms)
   now gives one step of throttle instead of none. The intro card hides on the sim's `raceStart`
   event, at most one frame after the press. Audio still unlocks inside the press handler, as
   browsers require.
6. **Cars start on the grid.** Cars are placed in their slots when the race is created. In the
   demo they sat at the world origin until the first sim step, which could show for one frame.
7. **Wheel spin** is set from the car's total distance driven (`odometer ÷ radius`) rather than
   added to each step. It looks the same.
8. **Rival lap times are tracked** in the sim (the HUD still shows only the rival's lap number).
9. **Page shell.** The CSS is the same, moved to `src/ui/styles.css` and loaded with a `<link>` so
   it is bundled. The demo's `claude:search` meta tag became a standard `description` meta tag.

## Things in the demo that looked like bugs (behavior kept)

- **Lap time can read `0:60.00`.** `fmt` rounds the seconds with `toFixed(2)` after splitting off
  the minutes, so 59.996 s shows as `0:60.00` instead of `1:00.00`.
- **Two throttle keys share one flag.** Holding Space and W, then releasing either one, cuts the
  throttle even though the other key is still down. Pointers are tracked one by one, so this only
  affects keys.
- **C, M and R repeat while held.** Holding C cycles the cameras quickly. Only the throttle keys
  ignore key repeat.
- **A tap from standstill can do nothing.** Below 23% throttle (9 ÷ 39), motor braking beats drive,
  so a car at rest doesn't move until the throttle has ramped for about 58 ms. Probably fine for
  the feel, but worth knowing for start lights in M2.
- **One upright frame after a respawn.** On respawn the car's rotation resets right away, but its
  position only moves back to the slot on the next step, so it can render for one frame upright at
  the spot where it landed.
- **The curvature cap never applies on this track.** After smoothing, the tightest corner has a
  radius of about 9.6 (player lane) and 9.7 (rival lane), well above `MIN_CORNER_RADIUS` = 5.2.

## Numbers that differ from the handoff

- **Tightest raw radius.** The handoff expected about 6.8 (player) and 7.7 (rival). The demo's
  geometry, measured the same way in three.js and in the port, gives **5.1 (player)** and
  **6.8 (rival)** from the unsmoothed sample-to-sample curvature. No reasonable measure gives
  6.8 and 7.7: smoothed curvature gives about 9.6 and 9.7. `tests/lane.test.ts` pins the measured
  values (±10%). The spec's "0.8-radius hairpin" doesn't appear in this track's geometry either.

## Decisions the spec doesn't cover

- **TypeScript 6.0.** TypeScript 7 is out, but typescript-eslint supports up to 6.0.
- **Extra small files** (allowed by the handoff): `sim/math.ts` (clamp and angle wrapping),
  `sim/track.ts` (centerline, normals and lanes from a track definition), `render/materials.ts`,
  `render/cars.ts` (copies car state onto the models), `render/scenery/scenery.ts` (runs the three
  scenery modules in the demo's order from one generator), `ui/dom.ts`, `ui/format.ts` and
  `audio/sound.ts` (audio context, motor and mute).
- **Track constants vs physics constants.** Track width, lane offsets and sample count live in
  `sim/demoTrack.ts`, because they are track data that moves to JSON in M2. `MIN_CORNER_RADIUS` and
  the curvature smoothing window are in `sim/tuning.ts` with the other physics constants. The
  spec's track JSON has a per-track `rMin`, so the radius may move to track data in M2.
- **Events.** `lapComplete` carries `isNewBest`, and a separate `newBest` event is also emitted.
  `raceStart` was added so the intro card reacts to the sim.
- **Wall clock only in `loop.ts`.** It caps a frame at 50 ms, as the demo did.
- **Tests use three.js as an oracle** for the spline. This is in `tests/`, so the sim still never
  imports three.js.
- **Smoke test against the production build.** Playwright builds the game and serves it with
  `vite preview`. `@playwright/test` is pinned to 1.63.0, matching the browser in the development
  container. CI installs Chromium for it.
- **`npm run lint`** runs ESLint, then `prettier --check`.
