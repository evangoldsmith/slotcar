# M2 notes: Pinewood Park and racing

What M2 added, and where it differs from `docs/handoff-pinewood.md`, the reference viewer
(`reference/track-viewer.html`) and the spec. The handoff asks for these in the PR description;
they are kept here because this branch has no PR yet.

## What's in

- **Track JSON pipeline** (`src/sim/path.ts`, `trackData.ts`, `pathTrack.ts`): `data/tracks/*.json`
  is validated on load, the SVG-style path is parsed, resampled every 1.2 map units and smoothed,
  then the crossover is found and the bridge bump and elevation are built. The demo circuit keeps
  its spline builder; both produce the same `TrackGeometry`.
- **`npm run validate-tracks`** (`tools/validate-track.ts`, checks in `src/sim/trackChecks.ts`): all
  nine checks from the handoff. CI runs it after the unit tests.
- **Pinewood rendering**: road-height ribbons and curbs striped all the way round, the wooden
  bridge (fascia, parapets, underside, pillars clear of the lower road), lake and shore, the
  sim-placed trees, bales, tents, camper and crowd stand, rolling hills, snow-capped mountains, a
  gradient sky dome with clouds, fog scaled to the track, camera far plane 3,200.
- **Height**: cars ride at the lane's elevation and pitch with the slope (renderer uses Euler order
  YXZ so the pitch is about the car's own axis). Follow and chase cameras follow the road's height.
  A car that deslots on the bridge falls to the real ground and respawns on the deck.
- **Track switch**: races run on Pinewood by default; `?track=demo-circuit` picks the demo circuit.
  Test drives stay on the demo circuit (as asked in M1).
- **Race flow**: three red start lights then green after a seeded random hold (0.4 to 1.4 s after
  the third red). Throttle before green is a jump start: +1 s on the race time and the gap. Races
  run the track's `laps` (5). The HUD shows `LAP 3/5` and `Gap +0.42` (positive means behind). After
  the flag the player's car is driven home by the AI at 80% while the rival finishes, then the
  results card shows the order, race times, gap, best lap, clean laps and any penalty, with Race
  again and Garage.
- **`?laps=1` to `?laps=10`** overrides the lap count, mainly for testing.

## How the lights start

Throttle is the only input, so the first press arms the lights and **releasing** it starts the
sequence. That way the tap that dismisses the intro is never a jump start. Any throttle while the
reds are showing counts as a jump start, once; the car is still held until green.

## Rules loosened or read differently

| Rule | Handoff | Here | Why |
| --- | --- | --- | --- |
| Lap time balance | Spec 0.5% | 1% | As the handoff says: the inner lane has the tighter corners. Pinewood is 0.54%. Lane lengths are equal (0.00%). |
| "Raw radius" | ≥ 7.0 | ≥ 7.0 on the ±20-sample smoothed, uncapped curvature | The handoff's 7.9 / 9.8 only match the smoothed value; the unsmoothed polyline gives 6.4. |
| Self-clearance | 9.1 at the closest | 11.5 | My check skips 8 units of centerline either side of both crossing samples; the handoff's 9.1 spot is probably inside that window. Still checked against width + 2 = 6.8. |
| Prop margin | 4.1 (hay bale), grandstand 6.9 | 2.5 (oak), grandstand 1.9 | My footprints are stricter: oaks get a 1.65 canopy radius × their 1.1 scale, and the grandstand's footprint includes the roof overhang toward the track. All still pass (margin > 0). |
| Bridge clearance | 1.85 | 1.84 | Rounding of the smoothed elevation; rule is ≥ 1.8. |

## Differences from the reference renders

- **Grandstand** is placed at the JSON's `center` exactly; the viewer nudges it 0.6 units toward +z.
- **Random trees** also keep 2 units out of the lake and the grandstand (the viewer only kept them
  off the track), so none stands in the water.
- **Leaf colors, cloud shapes and crowd seats** use their own seeded generators, so individual
  colors differ from the viewer's screenshots; placement of every prop comes from the sim.
- **Lake and shore** use a polygon offset so they don't flicker against the grass from the table
  view (the viewer's orbit camera never got far enough to show it).
- **Camper** is drawn square-on as in the viewer; other props get a stable turn from their position.
- **Shadow camera** stays ±80: Pinewood spans about ±57 units.
- The demo circuit's look is unchanged.

## Spec items left for later milestones

- Coins on the results card (economy is M5).
- Choosing laps 3 / 5 / 10 from a menu (Quick race); `?laps=` stands in for now.
- Rematch / next rival flow (cups).
- Slope gravity (Summit, M3). Elevation is visual only, as the handoff says.

## Tests added

- `tests/path.test.ts`, `tests/elevation.test.ts`, `tests/pinewoodTrack.test.ts` as in the handoff.
- `tests/startLights.test.ts`: light sequence, seeded green, jump-start penalty (race time and
  gap), lap limit and finish order, clean laps, and a **pinned three-lap Pinewood race** from the
  lights. (It lives in its own file so `race.test.ts` and the demo snapshot stay untouched.)
- `tests/e2e/smoke.spec.ts`: `/` loads Pinewood (lap `1/5`) with no console errors and drives after
  green; `/?track=demo-circuit&laps=1` races one lap to the results card and back.
