# Handoff: Pinewood Park

**Goal:** add Pinewood Park, the first real course, as a data-driven track. It is a figure-8 through the woods with a wooden crossover bridge by the lake, curbs, scenery and a sky. Both cars race it with the existing physics, and it becomes the default track. The demo circuit stays available for comparison and keeps its pinned test.

This builds on M0 (the ported demo). It covers the course part of milestone M2 in `docs/game-spec.md`. Start lights, 5-lap race flow and the results screen are a separate task.

## Read first

| File | What it is |
| --- | --- |
| `data/tracks/pinewood-park.json` | The track, ready to load. The source of truth for its shape, crossover and scenery. |
| `reference/track-viewer.html` | A working three.js (0.149.0) page that builds this track in 3D from the same data. Port its logic; don't copy it as one file. |
| `reference/pinewood-park-overview.png` | What the finished course should look like from above. |
| `reference/pinewood-park-bridge.png` | Close-up of the crossover bridge, pillars and parapets. |
| `docs/game-spec.md` | Overall spec. This brief replaces its "Track data format" section (see below). |

In `reference/track-viewer.html`, the functions to port are `parsePath`, `resampleClosed`, `smoothClosed`, `smoothArr`, `buildGeometry`, `makeLane` and `sampleLane` (into `src/sim/`). Port `ribbon`, `wall`, `buildTrackMesh`, `buildWoods`, `addHorizon`, `tree`, `crowdStand` and the sky block (into `src/render/`). Ignore the viewer's orbit camera, its UI and its simple speed-profile driving; the game already has its own.

## Definition of done

1. The game loads Pinewood Park by default. `?track=demo-circuit` still loads the original demo circuit.
2. Both cars race Pinewood with the existing physics, deslotting and respawn. They drive over the bridge and under it correctly.
3. The course matches the reference renders: track, red-and-white curbs, wooden bridge with pillars and parapets, lake, grandstand, gantry, trees, hay bales, tents, camper, rolling hills, distant mountains, sky and clouds.
4. `npm run validate-tracks` checks every file in `data/tracks/` and passes for Pinewood (checks below). CI runs it.
5. All existing tests pass unchanged, including the demo circuit's pinned lap times. New tests below pass.
6. The code follows `CLAUDE.md`: geometry and elevation are built in `src/sim/` with no three.js, and rendering only reads them.

## Out of scope

Start lights, race length and results screen, cars other than the demo car, garage, Summit and Harbor tracks, slope gravity (elevation is visual only for now, see Physics), menus. Don't change the demo circuit or its tuning.

## Track data format

Tracks are drawn on a 720 × 720 "map" (the same coordinates as the design mockups) and converted to world units:

```
worldX = (mapX − 360) × map.scale
worldZ = (mapY − 360) × map.scale
```

| Field | Meaning |
| --- | --- |
| `path` | The track centerline as an SVG-style path in map units, absolute commands only: `M`, `L`, `C` (cubic), `Q` (quadratic), `Z`. Its order is the driving direction. |
| `map.scale` | World units per map unit. 0.16 gives a 362-unit lap. Raise it to grow the whole course (0.21 ≈ 480 units). |
| `width`, `lanes` | Track width 4.8 and lane offsets ±1.2, the same as the demo. Lane 0 is the player. |
| `start` | Map point nearest the start/finish line. The line goes on the nearest sample that is not on the bridge. |
| `crossover.at` | Map point where the track crosses itself. |
| `crossover.upperHeading` | Map direction of the road that goes over the bridge. Of the two passes through `at`, pick the one whose tangent best matches this (dot product > 0.7). |
| `crossover.height` | Bridge height above the ground at the crossing, in world units. |
| `crossover.ramp` | Ramp length either side of the crossing, in map units along the track. |
| `crossover.lowerRaise` | Optional small lift for the lower road (0 here; Summit will use it). |
| `crossover.style` | `wood`, `stone` or `concrete`: color of bridge sides, parapets and pillars. |
| `curbs`, `barriers` | Red-and-white curbs along both edges, and barrier walls (city tracks only). |
| `scenery` | Prop positions in map units (see below). |

This replaces the spec's earlier sketch of `points` with per-point elevation and banking. Elevation now comes from the crossover (and, for Summit later, from terrain).

## Building the geometry (`src/sim/`)

Use the same steps and values as `buildGeometry` in the viewer:

1. **Parse** the path into a polyline: lines split every 3 map units, cubics into 30 steps, quadratics into 20.
2. **Resample** evenly every 1.2 map units (about 1,886 samples for Pinewood), then **smooth** the points twice with a ±2-sample moving average. This rounds off polyline joins.
3. **Convert** to world units. Compute tangents from neighboring samples and the left-hand normal `(tz, −tx)`, as in the demo.
4. **Crossover:** find samples within 3 world units of `crossover.at` that are a local minimum of distance over ±40 samples. There must be exactly two. The upper pass is the one matching `upperHeading`. Bump each sample by `height × smoothstep(1 − d / (ramp × scale))`, where `d` is the arc-length distance from the upper pass's sample (wrapping around the lap).
5. **Elevation** = ground (0 here) + bump, then smoothed ±6 samples.
6. **Lanes:** offset points, cumulative length, heading, and curvature exactly as the demo's `makeLane`: ±20-sample smoothing, capped at 1/RMIN for physics. Keep the uncapped value for props like hay bales.
7. Export one `TrackGeometry` type that both this builder and the existing demo track produce: centerline, normals, elevation, bump, lanes, start index, the crossing's two sample indices, and lap length. The demo track keeps its own builder; only the output type is shared.

## Physics

- Curvature and lap distance stay 2D (x and z), so all existing tuning still applies. The bridge changes 3D length by under 0.1%.
- Elevation is visual for now. The car's height is the lane elevation at its position, and the car is pitched by the slope over ±0.8 units of distance. Slope gravity comes with Summit.
- A car that deslots on or near the bridge tumbles down to the real ground (height 0 here), not to the deck. It respawns at its lane's elevation where it left, dropping in as usual.

## Rendering (`src/render/`)

Match `buildTrackMesh` and `buildWoods` in the viewer. Every ribbon follows the per-sample elevation.

| Piece | Spec |
| --- | --- |
| Track ribbons | Border ±3.4 (`#efe6d2`), curbs from 2.4 to 2.95 each side alternating red/white every 1.1 units (`#ff5a4e` / `#ffffff`), surface ±2.4 (`#4b5160`), braids and slots per lane as in the demo |
| Bridge (where elevation is 0.3 or more above ground) | Side fascia from the deck down 0.45, parapets 0.6 high at ±3.4, and an underside ribbon at −0.45, all in wood `#a8764f` |
| Pillars | 0.6 × 0.6 wooden posts every 14 samples where the bump is ≥ 0.8. Place them at ±2.8, skipping any closer than 4.2 to the lower road's centerline so the lower road stays clear. |
| Start | Checkered strip across the track and the red gantry from the demo, at the start index |
| Scenery | Lake (flat ellipse, `#6cc3e0`, light shore ring), grandstand with crowd and blue roof, pines and oaks, hay bales, two tents, camper, plus `randomTrees` placed with the seeded generator and kept `clearance` units away from the centerline |
| Horizon (`woods`) | 24 rolling green hills in a ring 250 to 480 units out, and 28 distant blue-grey mountains 950 to 1,230 units out, the tallest with snow caps. Mountains ignore fog. |
| Sky (shared by all tracks) | Gradient dome, radius 1,400 (top `#58ace6` to horizon `#d8f1fb`), and 20 low-poly cloud clusters. Fog matches the horizon color, near = 1.3 × track size, far = 6 × track size. Camera far plane 3,200. |
| Ground | Grass plane `#8fcf6f`, 5,000 units square, so it meets the fog at the horizon |

Cameras: the follow and chase cameras should follow the car's height, so they rise over the bridge. Table view should fit the new track's bounds. Widen the shadow camera if the track is bigger than ±80 units.

## `validate-tracks` (`tools/validate-track.ts`)

Run it against every JSON file in `data/tracks/` and fail with a clear message on any of these. Current Pinewood values are in brackets.

| Check | Rule | Pinewood now |
| --- | --- | --- |
| Path | Parses and closes | yes |
| Lane length balance | Within 0.5% | 362.0 / 362.0 |
| Lap time balance | Ideal lap per lane (speed profile at full grip, with braking and acceleration passes) within 1% | 16.13 s / 16.04 s (0.56%) |
| Tightest corner | Raw radius per lane ≥ 7.0 | 7.9 / 9.8 |
| Crossover | Exactly two passes through `at`, and one matches `upperHeading` | yes |
| Bridge clearance | Deck underside above the lower road at the crossing ≥ 1.8 | 1.85 |
| Self-clearance | Away from the crossover, no two parts of the track closer than width + 2 (6.8) | 9.1 at the closest |
| Start | Start index not on the bridge (bump < 0.1) | yes |
| Props | Every prop farther from the centerline than 3.4 + its own radius | closest margin 4.1 (a hay bale); grandstand 6.9 |

The spec says 0.5% for lap-time balance. Pinewood measures 0.56% because the inner lane gets the tighter corners, so this brief uses 1% until the owner decides otherwise.

## Tests

| File | Checks |
| --- | --- |
| `tests/path.test.ts` | `M L C Q Z` parsing, closure, even resampling within 1% |
| `tests/pinewoodTrack.test.ts` | Every validate-track rule above, run through the same functions the tool uses |
| `tests/elevation.test.ts` | Bump is 2.3 at the upper crossing sample, 0 at the lower one, 0 at the start, and never negative |
| `tests/race.test.ts` | New pinned 3-lap snapshot for Pinewood with the scripted controller. The demo snapshot stays as it is. |
| `tests/architecture.test.ts` | Still passes: the new sim code imports no three.js and uses no `Math.random` |
| `tests/e2e/smoke.spec.ts` | `/` loads Pinewood and `/?track=demo-circuit` loads the demo, with no console errors |

## Suggested order

1. Track JSON loader and types, path parser, resampling and smoothing, with tests.
2. Crossover detection and elevation, `TrackGeometry` for both tracks, lanes, with tests.
3. `tools/validate-track.ts` and the `validate-tracks` script, added to CI.
4. Render: elevated ribbons, curbs, bridge, pillars, start line.
5. Scenery, horizon and sky.
6. Car height and pitch, tumbling off the bridge, cameras following height.
7. Track switch by URL, Pinewood as default, pinned race snapshot, e2e smoke test.

## When you finish

In the PR description, list anything that differs from the reference renders or the numbers above, and any rule you had to loosen.
