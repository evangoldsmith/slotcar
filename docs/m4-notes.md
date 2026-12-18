# M4 notes: Harbor Street Circuit

What M4 added, and where it differs from `docs/handoff-harbor.md`, the reference viewer
(`reference/track-viewer.html`) and the reference renders. The handoff asks for these in the PR
description; they are kept here until the branch has a PR.

## What's in

- **Data**: `data/tracks/harbor-street-circuit.json`, loaded like Pinewood and Summit. New fields:
  `barriers`, `sidewalks`, `tunnel`, and in `scenery` the town (`land`, `water`, `buildings`,
  `floorHeight`, `awningColors`, `hotel`, `pool`, `palms`, `lamps`, `yachts`) and the `city`
  horizon. `barriers: false` (Pinewood, Summit) means none.
- **Geometry**: `TrackGeometry.inTunnel` marks the samples of the lower road between the tunnel's
  ends (`src/sim/pathTrack.ts`). `src/sim/tunnel.ts` answers "is this car in the tunnel" for the
  renderer and the sound.
- **Barrier bounce** (`src/sim/barriers.ts`): a tumbling car that crosses the barrier line (3.4
  from the centerline) is put back on it; if it was moving outward its outward speed is reflected
  at 30% and its spin halved. Constants are in `tuning.ts`. Tracks without barriers are untouched.
- **validate-tracks**: two new checks, "Overpass over tunnel" (deck underside ≥ roof top + 0.05)
  and "Buildings" (every building at least the barrier offset from the centerline). Street props,
  the hotel and the pool also count in the Props check.
- **Rendering**: pale `#cfd3da` border, red-and-white striped barriers with a white cap, sidewalks
  with a kerb, concrete overpass with pillars outside the tunnel walls, the tunnel (walls, roof,
  dark lintels, ceiling lights), the land slab with tiled paving and quay sides, the sea, 18
  buildings with windowed facades, doors, handles and striped awnings, flat roofs with parapet, AC
  and tank, terracotta hip roofs, the hotel sign and canopy, the pool with loungers, palms, lamps,
  yachts and the city horizon.
- **Tunnel**: cars fade to 60% brightness over 0.2 s inside it; the player's motor runs through a
  90 ms feedback delay (feedback 0.35, wet 0.4) that fades in and out over about 0.2 s; Follow and
  Chase drop under the roof instead of looking at it.
- **Menus**: Harbor is in the quick race list (no more "coming soon" tracks).
- **Tests**: `tests/harborTrack.test.ts`, `tests/barriers.test.ts`, `tests/tunnel.test.ts`, a
  pinned 3-lap Harbor race in `tests/race.test.ts`, and an e2e test that picks Harbor and drives.

## More detail than the handoff asks for

All placed from the JSON by the sim, like the other tracks' scenery:

- Four grandstands: two on the ground, and two standing on building roofs.
- Crowds along five barrier stretches (no fence; the barrier is the fence), and fans standing on
  five other flat roofs.
- Fans on the decks of the moored yachts, plus ten smaller seeded boats along the quay.
- Street furniture every 8 units along both sides of the road, on the sidewalk: lamps and street
  trees, kept off the tunnel, buildings, crowds and the water.
- Café tables with umbrellas, six flags around the circuit, bollards along the quay edge, and
  window boxes of flowers on the facades.
- A plain city of about 3,900 simple buildings on the land around the map (`scenery.outskirts`,
  `src/sim/outskirts.ts`): a grid of blocks out to 2,400 map units past the edge, split into one to
  three pastel buildings with tiled windows, rising from about 3 floors beside the map to 10 at the
  reach. All of it is two meshes (walls, roofs) with no shadows.
- An extra 4-floor building (18th) fills the gap between the two top-left blocks, straight ahead of
  the start.
- About 320 draw calls a frame: walls are merged per color, details are one vertex-colored mesh,
  and repeated props are instanced.

## Differences from the handoff

| Item | Handoff | Here | Why |
| --- | --- | --- | --- |
| Respawn time | 1.2 s on Harbor | 1.7 s everywhere | Asked for: the shorter per-track respawn is left out. `barriers.respawnSeconds` is removed from the JSON. |
| Section after the tunnel | S-bend past the pool, then a tight hairpin | One smooth left-hander out of the tunnel and a wide U-turn onto the start straight | Asked for: the track was too technical there. The path's tail is now `L 300 420 Q 240 420 240 480 L 240 560 C 240 633 140 633 140 560 Z`, the tunnel ends at x 302 (was 262), and the pool moves to `[176, 470, 28, 78]` between the two legs. |
| Lane length | 414.2 | 405.3 | The simpler section is shorter. |
| Tightest corner | 2.8 / 2.9, centerline 4.4 | 2.8 / 3.2, centerline 4.5 | The 2.9 was in the S-bend; the top hairpin is now the tightest corner in both lanes. |
| `aiSkill` | 0.84 / 0.9 / 0.96 | 0.947 / 0.982 / 0.9 | Hard is the expert driver's slip share, as on Pinewood and Summit. 125.8, 121.5 and 115.0 s for 5 laps with the demo car: Easy +9.3%, Normal +5.6% over Hard. |
| Lap time balance | 24.84 / 24.65 s with slope | 23.45 / 23.34 s flat, 23.60 / 23.43 s with slope | A shorter, faster lap; the balance is 0.71% with slope, within 1%. |
| Self-clearance | 9.1 | 11.0 | Measured away from the crossover the same way as the other tracks. |
| Tunnel walls | centered on ±3.7 | inner face at ±3.7, 0.5 thick | The road keeps its full 3.7 of room. The overpass pillars move out to 4.5 from the lower road (handoff 4.2) so they stay outside the walls. |
| Building doors | every building | not on faces against the tunnel wall | Their awnings would poke through into the tunnel. |
| Props check | — | closest margin 0.0 (a crowd) | Nothing overlaps; the closest pair just touch. |

No validation rule is loosened.
