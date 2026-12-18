# New tracks notes: Desert Canyon Run, The Living Room, Theme Park

What was built from `docs/handoff-new-tracks.md`, and where it differs from the handoff.

## Progression

- The tracks race after Harbor, in the order Desert, Living Room, Theme Park.
- Each opens with a win at the track before it on Normal or Hard (`trackUnlocks` in `data/progression.json`), the same rule as Summit and Harbor. They are not in a cup yet.
- `classStage` still uses only the first three tracks.
- Car ratings average the ideal lap over `RATING_TRACKS` (Pinewood, Summit, Harbor), so adding tracks moves no car between classes.

## Shared changes

- **Themes:** `desert`, `living` and `fairground`. Each reads its own `scenery` block through a typed reader in `src/sim/themes/`.
- **Crests:** the `crests` field. Crest heights are added before the elevation smoothing, and the start line avoids them.
- **Rock tunnel:** marks `inTunnel` between the samples nearest its `from` and `to`, on any stretch of road. The "overpass over tunnel" check runs only where the lower pass is actually in a tunnel.
- **Lane length:** `rules.laneLengthBalancePct` overrides the lane-length rule for one track. Only Theme Park uses it (6%).
- **Crossover styles:**
  - `trestle`: wooden bents with X braces.
  - `books`: the deck rests on stacks of hardback books.
  - `painted`: deck, parapets and pillars in `crossover.color`.
- **Crests and bridge parapets:** on a track with crests, the bridge looks at the crossover bump instead of the elevation, so crests don't get parapets.
- **Validator props check:** now covers the Desert's cacti and boulders and Theme Park's trees and standing fans.

## Differences from the handoff

| Item | Handoff | Here | Why |
| --- | --- | --- | --- |
| Desert crests | heights 1.1 and 1.0, lengths 34 and 32 | both 0.68 high, 62 long | The handoff's crests lifted a car at 23.1 with a 28.2% grade, so every car flew off at full throttle. These lift at 34.0, about 88% of the fastest top speed (38.8), with an 18.7% grade. |
| `minCrestLiftSpeed` (Desert) | 28 (placeholder) | 33.5 | Matches the tuned crests. 34 fails, because the measured 34.0 rounds up from 33.99. |
| Rock crest | rock slabs every 2 samples and boulders every 5 | a ridge the road climbs over, with lumpy shoulders running about 6 out on each side and angular boulders every 4 samples | Asked for: the rock looked unrealistic. |
| Crest sign | 40 samples before the crest | 14 samples before the crest's ramp starts | It stands on the approach, not on the ramp. |
| Rock tunnel | box walls, outer walls and roof, with boulders on top | one rock outcrop that follows the road: a lumpy outline with a bore through it, blocks on top and boulders heaped at both mouths | Asked for: the tunnel looked unrealistic. |
| Arch and buttes | stacked boxes | the arch is a rock spine with thick legs, a thinner span and rubble; the buttes are roughened, banded stacks | Same reason. |
| Living Room `window` field | `window` | `roomWindow` | The architecture test forbids the word `window` in `src/sim`. |
| Living Room walls | hide via a per-frame update | hide in `scene.onBeforeRender`, for whichever camera is about to draw | This also works in split screen, where each camera may need a different wall hidden. |
| Cat | about 4 long | twice that | At the handoff's size it was hard to see on the toy-scale sofa. |
| Theme Park boundary | hedge blocks (`hedge`) | a fairground fence (`fence`): painted posts with gold finials, white picket panels that swoop up between posts, bunting, and flower planters | Asked for. It keeps the same gaps for the entrance and the grandstand. |
| Theme Park crowds | `crowds` | `fanLines` (lists of [from, to] pairs) | `crowds` already means fenced crowds on the other tracks. |
| Theme Park animation | an `update(dt)` hook | the existing `World.update` with its time accumulator | Under `prefers-reduced-motion` the rides stay in their first pose. The grandstand fans still cheer, as on every track. |

## Tuning

Ideal laps with the demo car, with slope, lane 1 / lane 2 (pinned in `tests/newTracks.test.ts`):

| Track | Ideal lap | Medals (bronze / silver / gold) | `aiSkill` (easy / normal / hard) | 5 laps: Normal and Easy over Hard |
| --- | --- | --- | --- | --- |
| Desert Canyon Run | 17.72 / 17.66 | 18.8 / 17.5 / 16.8 | 0.916 / 0.97 / 0.9 | +5.7%, +9.7% |
| The Living Room | 18.61 / 18.79 | 19.8 / 18.5 / 17.8 | 0.94 / 0.985 / 0.85 | +5.7%, +9.6% |
| Theme Park | 26.70 / 26.79 | 28.3 / 26.5 / 25.4 | 0.952 / 0.998 / 0.87 | +6.2%, +9.9% |

- Medals are about 1.06×, 0.99× and 0.95× of the ideal lap.
- Theme Park's Normal rival stays at +6.2% because its skill is already near the top of the range.
- Two class pace cars are set per track in `data/classes.json`, so a class rival stays as far behind as on the other tracks:
  - Desert: A is 6 / 6 / 5.
  - Theme Park: S is 8 / 7 / 5.

## Not done

- **Living Room furniture:** the validator's props check doesn't cover it. The furniture is placed by the handoff's rectangles and checked by eye in renders.
- **Cups:** the new tracks are not in the cup system yet.
