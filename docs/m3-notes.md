# M3 notes: Summit Hill Climb and slope physics

What M3 added, and where it differs from `docs/handoff-summit.md`, the reference viewer
(`reference/track-viewer.html`) and the reference renders. The handoff asks for these in the PR
description; they are kept here until the branch has a PR.

## What's in

- **Data**: `data/tracks/summit-hill-climb.json`, loaded like Pinewood. New fields: `elevation`,
  `terrain`, `rules`, `crossover.lowerRamp`, `scenery.weatherStation`, `scenery.rocks`,
  `scenery.horizon`, and `randomTrees` as one field or a list of fields (each with `maxHeight`
  and `pineShare`). Pinewood's file gains `rules`.
- **Terrain** (`src/sim/terrain.ts`): the natural height field (mountain, ripple, peaks) and the
  shaped ground with a flat ledge cut for the road, blended back to the hillside. Bridge samples
  are not cut. Physics (tumbling cars landing), scenery placement and rendering all use it.
- **Elevation**: base height from the terrain, presmoothed ±25 samples, grade limited to 15%
  (`src/sim/elevation.ts`), plus the bridge bump and the lower-road raise, smoothed ±6. Lanes
  carry `slope` and vertical curvature (smoothed ±20).
- **Physics on every track**: gravity along the slope (g = 30), grip scaled by crests and dips
  (capped at 1.5×), crest lift (the car leaves the slot when `1 + v²·kv/g ≤ 0`, launching mostly
  upward), the AI profile braking for gravity and using effective grip, and the expert (Hard)
  driver looking ahead for crests.
- **validate-tracks**: per-track `rules`, lap balance flat and with slope, ribbon fold, grade and
  crest lift speed, on top of the Pinewood checks. CI already runs it.
- **Rendering**: inner and outer terrain colored by height and steepness, the 5,000-unit plane,
  stone bridge (with a pale coping on the parapets) and pillars standing on the terrain, no curbs,
  rocks, the weather station, the mountain horizon, fog and a shadow scaled to the track.
- **Cameras**: Follow and Chase sit at the road's height behind the car and look at its height
  ahead, so they pitch with hills, and never drop below 1.5 above the ground. Table view frames the
  track's height as well as its bounds.
- **Menus**: Summit is in the quick race track list; races (and the garage's Race button) use the
  picked track. `?track=summit-hill-climb` still overrides it.

## More detail than the handoff asks for

All placed from the JSON by the sim, like Pinewood's scenery:

- A grandstand on the start straight, a pit garage opposite, and a paddock with parked cars, tents
  and a camper.
- Fenced crowds at five hairpins and along the summit straight, all standing on the hillside.
- Flags at the start and on the summit.
- A second, denser field of trees on the lower slopes (mostly pines), on top of the handoff's
  sparse 200.
- The weather station has a concrete base, door and window, a red-and-white mast, a spinning cup
  anemometer, a swinging wind sock and a solar panel.
- Buildings on a slope stand on a concrete plinth instead of floating or sinking.

## Differences from the handoff numbers

| Item | Handoff | Here | Why |
| --- | --- | --- | --- |
| Lap time balance, with slope | 32.29 / 32.36 s | 32.07 / 32.12 s | The ideal lap uses the sim's dip grip cap and crest lift limit; the balance is 0.14%, within 1%. |
| Self-clearance | 9.0 | 10.8 | Measured away from the crossover the same way as on Pinewood. |
| Rocks | 45 | 43 | 20 tries per rock in the ±120 field; few spots are above 9 and clear of the road. |
| `aiSkill` | 0.84 / 0.9 / 0.96 | 0.945 / 0.985 / 0.9 | Hard is now the expert driver's slip share. The values give the same spread as the Pinewood tuning (Easy +9.5%, Normal +5.6% over Hard): 172.9, 166.7 and 158.0 s for 5 laps with the demo car. |

## Pinewood's bridge

With crest physics, Pinewood's original ramps (100 map units) lifted a car off the bridge at 27.3,
under the handoff's rule of 30, and every car reaches that on the start straight. The ramps are now
120 map units, which puts the lift speed at 31.9: the demo car, Civic and M2 take the bridge flat
out, and only the 911 (about 34 there) has to lift. No rule is loosened.

## Pinewood lap times

With slope physics and the softer ramps, Pinewood's pinned 3-lap race is 52.36 s for the player
(52.29 s before slope physics) and 54.84 s for the rival (54.59 s). The rival levels still give
Easy 1:27.3, Normal 1:24.1 and Hard 1:19.8 over 5 laps. The demo circuit's pinned race is unchanged.

## Rendering load

A long Summit session kept a laptop's GPU at full load until the machine overheated, so rendering
got lighter (the sim and lap times are untouched):

- Frames are drawn at most about 60 times a second, even on a 120 Hz screen (`src/loop.ts`).
- (`docs/performance-notes.md` has the current Performance mode.) With Settings → Graphics → Performance, the pixel ratio steps down by 0.25 (not below 1) when
  frames run slower than about 48 fps, and steps back up once they stay quick
  (`src/render/resolution.ts`). Quality, the default, always draws at full resolution.
- Trees and rocks are instanced batches, one per shape and color, and each crowd's fence is one
  merged mesh. Draw calls per frame fell from 1,470 to 466 on Summit and from 1,731 to 470 on
  Pinewood. Every tree and rock keeps its place, size and color.

## Known limit

The grade limit runs the reference viewer's passes in its order. A steep hill sitting right on the
start line would leave a step at sample 0. No track has one, and validate-tracks' Grade check
would catch it.
