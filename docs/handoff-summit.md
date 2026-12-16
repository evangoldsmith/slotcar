# Handoff: Summit Hill Climb

**Goal:** add Summit Hill Climb, the second course. Switchbacks climb a mountain, a summit straight runs past a weather station, and the descent crosses over the start straight on a stone bridge. The track sits in real terrain with snowy peaks around it. This is also when elevation starts to matter in the physics: slopes speed cars up or slow them down, and crests make them light.

This builds on the Pinewood Park work (`docs/handoff-pinewood.md`): the track JSON loader, path pipeline, crossover elevation, `TrackGeometry`, `validate-tracks`, sky and track rendering. It is milestone M3 in `docs/game-spec.md`. Where this brief and the Pinewood brief differ, this one wins for Summit.

## Read first

| File | What it is |
| --- | --- |
| `data/tracks/summit-hill-climb.json` | The track, ready to load: path, crossover, terrain, scenery and validation rules |
| `reference/track-viewer.html` | The 3D viewer (three.js 0.149.0). For Summit, port `natural`, `gradeLimit`, `buildMountain` and the mountain branch of `buildGeometry` and `addHorizon`. It is the same file as in the Pinewood handoff, updated, so replace the old copy. |
| `reference/summit-overview.png` | The whole course from above, with the surrounding peaks |
| `reference/summit-bridge.png` | The stone bridge over the start straight, with pillars |
| `reference/summit-climb.png` | A switchback cut into the slope: the flat ledge and the rock faces above it |

## Definition of done

1. `?track=summit-hill-climb` loads Summit, and it can be raced with both cars.
2. The road never disappears into the terrain. Check by driving a full lap with the follow camera.
3. Slope gravity, crest and dip grip, and crest lift work as described under Physics, on every track that has elevation.
4. The course matches the reference renders: terrain colors by height and steepness, the ring of peaks, trees and rocks, weather station, stone bridge, no curbs.
5. `npm run validate-tracks` passes for all three tracks with the new checks below, and CI runs it.
6. The demo circuit's pinned test is unchanged. Pinewood's pinned snapshot is updated on purpose, because its bridge ramps now have slope physics; say so in the commit.

## Out of scope

Banked corners (the spec mentions them, but the data has no banking yet), start lights and race flow, other cars, the Harbor track.

## New and changed data fields

| Field | Meaning |
| --- | --- |
| `map.scale` 0.24 | 1.5× Pinewood's scale, giving a lap of about 642 units |
| `crossover.lowerRaise`, `crossover.lowerRamp` | Lifts the lower road by 0.6 around the crossing, smoothstepped over 70 map units of track either side, so it sits just above the terrain under the bridge |
| `crossover.style` `stone` | Bridge sides, parapets and pillars in `#9aa0a8` |
| `curbs` `false` | Cream border only, no red-and-white curbs |
| `elevation.source` `terrain` | The road's base height is the terrain height at the centerline |
| `elevation.presmooth`, `elevation.maxGrade` | Smooth that base height ±25 samples, then limit its grade to 15% (see Geometry) |
| `terrain` | Height-field parameters (below). All `peaks` are in world units; everything else positional is in map units. |
| `scenery` | Weather station, random trees and rocks, horizon style |
| `rules.minRadius`, `rules.maxGradePct` | Per-track validation limits. Hairpins here are tighter than Pinewood's, so the minimum radius rule is 4.0. Pinewood's file should get `"rules": { "minRadius": 7.0, "maxGradePct": 25 }`. |

## Terrain (`src/sim/terrain.ts`, pure)

Natural height at world point (x, z):

```
mountain = 21 × exp(−((x − cx)/sx)² − ((z − cz)/sz)²)
           cx, cz = mountain.center converted to world; sx = 190 × scale; sz = 200 × scale
ripple   = 0.5 × sin(0.08 x) × cos(0.07 z)
peaks    = Σ height × exp(−((x − px)² + (z − pz)²) / radius²)    for each [px, pz, height, radius]
natural  = mountain + ripple + peaks
```

Shaped height, which is what the ground actually is, cuts a flat ledge into the slope for the road:

- Find the nearest road sample that is not on the bridge (bump < 0.3). Use a spatial hash with 9-unit cells and search the 3 × 3 neighborhood.
- Within `WH + 2.2` (4.6) of it, the ground is `roadElevation − 0.22`.
- From there to 3.5 units further out, blend to the natural height with smoothstep.
- Beyond that, the ground is the natural height.

Both rendering and physics use the shaped height. Physics needs it for where a tumbling car lands.

## Geometry changes (`src/sim/`)

The Pinewood pipeline, plus:

1. Base height per centerline sample = `natural(x, z)`, smoothed ±25 samples.
2. **Grade limit:** run 6 passes around the loop, forward then backward. Each pass clamps every sample to within `maxGrade × segment length` of its neighbor. The road's own slope then stays under 15% however steep the mountain is (the raw mountain reaches 53%).
3. Elevation = base + crossover bump (ramp 130 map units) + lower-road raise, smoothed ±6 samples.
4. Lanes and curvature are unchanged. Also compute each lane's **vertical curvature** `kv` (second derivative of elevation over distance, smoothed ±20 samples). It is negative on crests.

## Physics (all tracks)

Use g = 30 units/s², the toy scale from the spec.

| Effect | Rule |
| --- | --- |
| Slope | Add `−g × slope` to acceleration, where slope = rise over run along the lane. Uphill slows you; downhill speeds you up. |
| Crest and dip grip | Effective grip = `GRIP × clamp(1 + v² × kv / g, 0, 1.5)`. Grip drops on crests and rises in dips. Use it in the corner-load formula. |
| Crest lift | If `1 + v² × kv / g ≤ 0`, the car leaves the slot even on a straight, and deslots with a mostly upward launch |
| AI speed profile | The braking pass uses `BR + BRK × v + g × slope`, and the corner speed uses effective grip, so rivals respect hills |
| Tumble and respawn | The tumbling car lands on the shaped terrain height, not y = 0. Respawn drops it back at its lane's elevation, as on Pinewood. |

Expected crest lift speeds are about 34 (lane 0) and 32 (lane 1), against a top speed of 34. So crests only bite when you arrive flat out, which is the intended "lift before the crest" moment.

## Rendering (`src/render/`)

| Piece | Spec |
| --- | --- |
| Inner terrain | 224 × 224 units, 240 segments, from the shaped height, flat-shaded, colored per triangle (below) |
| Outer terrain | 1,500 × 1,500, 150 segments, natural height lowered 0.1, skipping triangles inside the inner square minus 4 units. A 5,000-unit plane at −0.3 sits under everything. |
| Terrain colors | Steep faces (normal y < 0.72) rock `#8f969f`. Otherwise by average height: < 3 `#6fb35c`, < 8 `#86bf6a`, < 13 `#a9b487`, < 18.6 `#a3aab3`, above that snow `#f3f6fa`. Everything above 30 is snow. |
| Track | Pinewood's ribbons without curbs. Bridge in stone, with pillars kept 4.2 clear of the lower road and standing on the terrain height. |
| Trees | 200 seeded trees within a 440-unit span, at least 7.4 from the road, only where the ground is below 14 |
| Rocks | 45 dodecahedron rocks, 0.7 to 2.1 in size, within ±120, only where the ground is above 9, at least 6.4 from the road |
| Weather station | At map (350, 112): white hut 3.2 × 2.2 × 2.6, red roof, 5-unit red mast with a white ball |
| Horizon `mountain` | As Pinewood's distant mountains but taller (up to about 490), most with snow caps, no rolling hills |
| Fog and shadows | Fog 1.3× to 6× the track size (about 172). Shadow camera ±0.75 × size. |

Cameras: the follow and chase cameras pitch with the slope, as the spec says. Table view fits the larger bounds.

## `validate-tracks` additions

New checks apply to every track. Summit's values today:

| Check | Rule | Summit now |
| --- | --- | --- |
| Lane length balance | Within 0.5% | 642.1 / 642.1 |
| Lap time balance, flat | Within 1% | 31.99 / 31.93 s (0.2%) |
| Lap time balance, with slope | Within 1%, using the slope rules above | 32.29 / 32.36 s (0.2%) |
| Tightest corner | Raw lane radius ≥ `rules.minRadius` (4.0) | 4.3 / 5.1 |
| Ribbon fold | Centerline radius > 3.4, so the inner border never folds over itself | 5.7 |
| Grade | Steepest lane grade ≤ `rules.maxGradePct` (23) | 21.9% / 19.5% |
| Crest lift speed | ≥ 30 in both lanes | 34.3 / 31.7 |
| Bridge clearance | Deck underside above the lower road ≥ 1.8 | 2.75 |
| Self-clearance | Away from the crossover, ≥ width + 2 (6.8) | 9.0 |
| Start | Not on the bridge | yes |
| Props | Weather station clear of the road | 12.1 from the centerline |

## Tests

| File | Checks |
| --- | --- |
| `tests/terrain.test.ts` | `natural` matches the formula at a few points. The ledge is flat at the road and blends back to natural. Bridge samples are not cut into the ground. |
| `tests/gradeLimit.test.ts` | After limiting, no step exceeds `maxGrade × segment`. Flat input is unchanged. The loop wraps correctly. |
| `tests/slopePhysics.test.ts` | On a constant uphill grade a car tops out lower than on the flat, and downhill higher. A crest with `kv` past the lift limit deslots at speed and not when slow. A dip raises the corner limit. |
| `tests/summitTrack.test.ts` | Every validate-track rule above |
| `tests/race.test.ts` | New pinned snapshot for Summit. Pinewood's snapshot updated. Demo snapshot unchanged. |

## Suggested order

1. Data fields and `rules` in the loader. Add `rules` to Pinewood's JSON.
2. `terrain.ts` with tests, then the elevation pipeline (presmooth, grade limit, lower raise) with tests.
3. Slope, crest and dip physics, AI profile changes, and tumbling onto terrain, with tests. Re-pin Pinewood.
4. `validate-tracks` additions, run in CI.
5. Terrain meshes and colors, stone bridge, trees, rocks, station, mountain horizon.
6. Cameras pitching with slope, then a full-lap visual check with the follow camera.

## When you finish

In the PR description, list differences from the reference renders or the numbers above, any loosened rule, and how much Pinewood's lap times moved with slope physics.
