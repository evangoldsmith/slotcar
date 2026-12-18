# Handoff: Harbor Street Circuit

**Goal:** add Harbor Street Circuit, the final course. Back-to-back corners wind through a seaside town:
- a hotel hairpin
- a raised street that crosses over a covered tunnel (the crossover)
- a chicane on the harbor front
- S-bends by a pool
- red-and-white barriers all the way round

The town has detailed low buildings, tiled paving, a quay with palms and lamps, and yachts in the water.

This builds on the Pinewood Park work (`docs/handoff-pinewood.md`): the loader, path pipeline, crossover, `TrackGeometry`, `validate-tracks`, sky and track rendering. If Summit (`docs/handoff-summit.md`) is already in, its slope physics also applies to the overpass ramps here. If not, the ramps stay visual only, like Pinewood's. It is milestone M4 in `docs/game-spec.md`.

## Read first

| File | What it is |
| --- | --- |
| `data/tracks/harbor-street-circuit.json` | The track, ready to load: path, crossover, barriers, tunnel, buildings, props and validation rules |
| `reference/track-viewer.html` | The 3D viewer (three.js 0.149.0). For Harbor, port `buildCity`, `building`, `facade`, `stripeMat`, `palm` and the barrier and sidewalk parts of `buildTrackMesh`. It is the same file as in the other handoffs, updated, so replace the old copy. |
| `reference/harbor-overview.png` | The whole circuit from above |
| `reference/harbor-overpass.png` | The raised street crossing the tunnel roof |
| `reference/harbor-chicane.png` | The harbor-front chicane dipping toward the quay, with palms and lamps |
| `reference/harbor-street.png` | Street-level detail: shuttered windows, doors, striped awnings, rooftop units |

## Changes from the design mockup

The 3D model and this data differ from the original mockup on purpose:
- **Chicane:** it now kicks toward the water instead of away. With the old direction, the right-hand lane was 1.8% faster per lap. Flipped and slightly deeper, the gap is 0.5%.
- **Overpass:** 3.4 high with 160-unit ramps (was 3.2 and 130), so it clears the tunnel roof.
- **Building 10:** moved and shrunk so it stays behind the barrier at the first corner. The reference renders were taken just before this nudge.

## Definition of done

1. `?track=harbor-street-circuit` loads Harbor, and it can be raced with both cars.
2. Barriers work as described under Physics: a deslot bounces off the wall and respawns after 1.2 s.
3. The tunnel darkens the cars inside it and adds an echo to the player's motor.
4. The course matches the reference renders, including buildings with windows, doors and awnings, paving, quay, palms, lamps, hotel sign, pool and yachts.
5. `npm run validate-tracks` passes for every track with the checks below.
6. Earlier tracks' pinned snapshots are unchanged.

## Out of scope

Night race, start lights and race flow, other cars, interiors, pedestrians, collisions between cars.

## New data fields

| Field | Meaning |
| --- | --- |
| `crossover.style` `concrete` | Overpass sides, parapets and pillars in `#cfd3da` |
| `barriers` | Walls at ±3.4 from the centerline, 0.55 high, red and white stripes every 1.4 units. Not on the raised overpass, which has its own parapets. `respawnSeconds` 1.2. |
| `sidewalks` | Ribbons from 3.4 to 5.2 out from the centerline each side, `#d8c8a8`, not on the overpass |
| `tunnel` | Covered section along the lower road between two map points: walls 2.5 high at ±3.7, a roof 0.35 thick, dark lintels at both ends. `echo` turns on the motor echo. |
| `scenery.land` | Land polygon in map units: extruded slab 1 unit deep, top at 0, tiled paving on top, quay stone on the sides. The water plane is at −0.6. |
| `scenery.buildings` | Rects in map units, each with color, floor count (1.25 units per floor) and roof style. These floor counts replace the viewer's random ones. |
| `scenery.hotel`, `pool`, `palms`, `lamps`, `yachts` | Positions in map units; yacht rotation in radians |
| `rules.minRadius` 2.5 | The hotel hairpin is the tightest corner in the game, deliberately. Physics still caps it at RMIN 5.2. |

## Physics

| Effect | Rule |
| --- | --- |
| Barrier bounce | During a tumble, if the car's distance from the centerline passes 3.4 on the outside, reflect its outward velocity at 0.3× and damp spin by half. Cars never fly far on this track. |
| Respawn time | 1.2 s on tracks with `barriers` (1.7 elsewhere). Make respawn time per track rather than a single constant. |
| Overpass ramps | About 20% grade. With Summit's slope physics in, they slow cars uphill and speed them up downhill. Without it, they're visual only. |

## Tunnel

- Mark lane samples inside the tunnel span (projected onto the lower pass) with an `inTunnel` flag in `TrackGeometry`.
- **Light:** the roof already casts a shadow over the road. Also scale the cars' material brightness to about 0.6 while they're inside.
- **Sound:** while the player's car is inside, route the motor through a short feedback delay (about 90 ms, feedback 0.35, wet 0.4). Fade it in and out over 0.2 s.

## Rendering (`src/render/`)

| Piece | Spec |
| --- | --- |
| Track | Border `#cfd3da`, curbs, barriers, sidewalks. Concrete overpass with parapets and pillars kept 4.2 clear of the lower road, which puts them outside the tunnel walls. |
| Paving | Canvas texture of 4 × 4 square tiles in warm stone shades with `#cdbb98` joints, repeating every 4 world units on the land's top face. Quay sides `#b9a888`. |
| Building walls | Box per building with a facade texture repeated per 2 units across and per floor. One bay = colored wall, dark shutters either side, white-framed window with mullions and a glass highlight, sill shadow. |
| Building roofs | Flat roofs get a parapet rim, an AC unit and a water tank. Roofs marked `pitched` get a four-sided terracotta hip roof (`#c8623d`). |
| Doors | On the face nearest the circuit: 1 door on faces up to 5 units wide, 2 up to 9, 3 beyond. Each door is dark wood with a brass handle and a striped awning (colors from `awningColors`), tilted down slightly. |
| Hotel | 4 floors, `#ffd9e2`, red "HOTEL" sign on the roof edge facing the hairpin |
| Pool | White rim, blue water, beside the S-bends |
| Quay | Palms (curved trunk, 7 drooping fronds) and street lamps (dark pole, warm glowing globe) |
| Yachts | 6 simple white hulls with cabins and masts |
| Horizon `city` | Green-blue hills only on the land side (west and north), lower than the mountain ranges. Open sea elsewhere. |

## `validate-tracks` additions

| Check | Rule | Harbor now |
| --- | --- | --- |
| Lane length balance | Within 0.5% | 414.2 / 414.2 |
| Lap time balance, flat | Within 1% | 24.63 / 24.50 s (0.53%) |
| Lap time balance, with slope | Within 1% | 24.84 / 24.65 s (0.77%) |
| Tightest corner | Raw lane radius ≥ `rules.minRadius` (2.5) | 2.8 / 2.9 |
| Ribbon fold | Centerline radius > 3.4 | 4.4 |
| Grade | ≤ `rules.maxGradePct` (21) | 20.1% / 19.9% |
| Bridge clearance | Deck underside above the lower road ≥ 1.8 | 2.94 |
| Overpass over tunnel | Deck underside ≥ tunnel roof top (2.85) + 0.05 | 2.94 |
| Self-clearance | Away from the crossover, ≥ 6.8 | 9.1 |
| Buildings | Every building rect at least 3.4 from the centerline (behind the barrier line) | closest 3.52 |
| Props | Palms and lamps at least 3.4 from the centerline beyond their own size | 7.4 or more |

## Tests

| File | Checks |
| --- | --- |
| `tests/harborTrack.test.ts` | Every validate-track rule above |
| `tests/barriers.test.ts` | A tumbling car crossing 3.4 outward is reflected and ends up inside the barrier line, and respawn takes 1.2 s on Harbor and 1.7 s elsewhere |
| `tests/tunnel.test.ts` | `inTunnel` is true only along the lower pass between the tunnel ends, and false on the overpass above it |
| `tests/race.test.ts` | New pinned snapshot for Harbor. Others unchanged. |
| `tests/e2e/smoke.spec.ts` | Harbor loads with no console errors |

## Suggested order

1. Loader support for the new fields, with per-track respawn time.
2. Geometry: path, crossover, `inTunnel`. Run `validate-tracks` with the building and prop checks.
3. Barrier bounce and respawn, with tests.
4. Track rendering: barriers, sidewalks, concrete overpass, tunnel structure.
5. Land, paving, quay and water, then buildings (walls, roofs, doors, awnings), hotel, pool, palms, lamps, yachts, city horizon.
6. Tunnel light and echo, then a full-lap check with the follow camera.

## When you finish

In the PR description, list differences from the reference renders or the numbers above, and any loosened rule.
