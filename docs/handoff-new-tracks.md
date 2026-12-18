# Handoff: three new tracks

**Goal:** add three courses after Harbor Street Circuit:

- **Desert Canyon Run** (`desert-canyon-run`): a speed track through a red-rock canyon. It has long straights and two crests. One crest climbs over a rock outcrop before a rock arch. There is a tight hairpin, and a flat-out sweeper runs through a rock tunnel. A wooden trestle carries the crossover.
- **The Living Room** (`the-living-room`): a slot track set up on a rug. It runs around a sofa (with a sleeping cat), a coffee table, an armchair, a TV, a toy box and a teddy bear. A ramp resting on stacks of books carries the crossover. It is the twistiest track, built to reward handling.
- **Theme Park** (`theme-park`): a fairground lap built around a carousel. The signature corner is a three-quarter loop around the carousel. The park also has a Ferris wheel, a roller coaster that swoops out over the track, a drop tower, bumper cars, food stands and an entrance gate. A painted midway bridge carries the crossover.

This builds on the existing loader, path pipeline, crossover, `TrackGeometry`, `validate-tracks`, sky and track rendering, and Summit's slope physics.

**Suggested order:** do one track per PR, in this order: Desert, Living Room, Theme Park. Desert needs the fewest new systems. The Living Room is the first indoor track. Theme Park has the most moving parts.

## Read first

| File | What it is |
| --- | --- |
| `data/tracks/desert-canyon-run.json` | Desert track: path, crossover, crests, rock tunnel, scenery, rules |
| `data/tracks/the-living-room.json` | Living Room track: path, crossover, room and furniture layout, rules |
| `data/tracks/theme-park.json` | Theme Park track: path, crossover, rides, park layout, crowds, rules |
| `reference/new-tracks-viewer.html` | The 3D viewer (three.js 0.149.0) with all three tracks, one tab each. Every model in the renders is built here, so port from it. The main functions are `buildDesert`, `buildLiving`, `buildPark`, `rbox`, `bookStack`, `horse` and `stripeTex`, plus the track-mesh and geometry changes listed below. The JSON coordinates match the viewer's map coordinates. |
| `reference/*.png` | Reference renders for each track (listed under each track below) |

The three new themes need new scenery fields. Each track's `scenery` block in the JSON is the proposed shape. Adjust names to fit `trackData.ts` conventions, but keep the coordinates.

## Definition of done

1. `?track=<id>` loads each track, and it can be raced with both cars.
2. Each course matches its reference renders: models, colors, layout, lighting.
3. Moving scenery animates on the fairground. It holds still when `prefers-reduced-motion` is set.
4. `npm run validate-tracks` passes for every track, with the rule additions below.
5. The new tracks appear in the race and time-trial menus after Harbor. They are locked behind the existing progression, so decide where they unlock (see Menus and progression).
6. Earlier tracks' pinned snapshots are unchanged.

## Out of scope

Night versions, weather, new cars, interactions with scenery other than the existing deslot and tumble, and sound beyond the tunnel echo.

## Shared changes

### Themes

Add `desert`, `living` and `fairground` to `TrackTheme`. Don't use `park` for the theme park: that name is already the demo track's theme.

| Theme | Sky | Lights | Ground |
| --- | --- | --- | --- |
| `desert` | Horizon `#f6e6c8`, top `#4f9fdc`, clouds on | Hemisphere `#f2f6ff` / `#c48a5a` at 0.75. Sun `#fff2dc` at 0.95. | Sand `#e8bb7d` |
| `living` | No sky dome or clouds. Background and fog `#efe6da`. | Hemisphere `#fff6ea` / `#9a7a5a` at 0.8. Sun `#fff0d8` at 0.8 (window light). Warm point light in the floor lamp. | Wooden floorboards, with the rug on top |
| `fairground` | Same as Pinewood: horizon `#d8f1fb`, top `#58ace6` | Same as Pinewood | Grass `#8cc66a`. Horizon scenery is the woods set. |

`horizon: "desert"` is new. It is a ring of distant flat-topped mesas (7-sided tapered cylinders) in `#d9946a`, `#c98261` and `#e3a77a`, 900 to 1220 units out. See `addHorizon` in the viewer.

### Crossover styles

| `style` | Look |
| --- | --- |
| `trestle` (Desert) | Brown wood deck sides and parapets `#9c6a3c`, with wooden pillars |
| `books` (Living Room) | Cream deck sides `#f1ebe0` and no pillars. The deck rests on stacks of hardback books instead. Each stack is placed every 8 samples where the deck is more than 0.6 above the floor, and kept more than 5.4 from the lower road. Books lie crosswise under the deck, (W + 3.4) wide and 2.9 deep. Each book is 0.38 to 0.7 thick, with colored covers from `scenery.bookColors`, a spine, and cream pages `#f5efdf` showing on three sides. See `bookStack` and `book`. |
| `painted` (Theme Park) | Deck sides, parapets and pillars in `crossover.color` `#f2c23e` |

**Ramp change:** all three bridges are 3.0 high with 150-unit ramps. That is longer than the 3D viewer uses (125, 115 and 120, and 3.2 high for the Living Room). With the viewer's shorter ramps, the crest-lift check failed (26 to 29 against 30). With these values, all three bridges lift at 34, leave 2.54 of clearance under the deck, and stay under 18.7% grade.

### Crests (Desert only)

The new top-level field `crests` adds bumps to the road's height. Each crest has:
- `at`: a map point on the road
- `height`, in units
- `length`: half-length along the road, in map units
- `rock` and `sign` flags

The height is `height × smoothstep(1 − d / (length × scale))`, where `d` is the distance along the road from the sample nearest `at`. Add it before the final elevation smoothing, the same way as the crossover bump. Both lanes get it.

- **`rock: true`:** fill the whole raised stretch with rock, so the road visibly climbs over a ridge. Every 2 samples where the raised road is more than 0.08 above the ground, place a rock slab (W + 2) wide and 0.5 deep, from the ground up to the road. Every 5 samples, add three boulders spilling out on each side (dodecahedrons in the rock colors), getting lower the further they are from the road.
- **`sign: true`:** place a yellow triangular warning sign on a post 40 samples before the crest, (WH + 2.2) off to the side.

**Crests are meant to launch a car at full speed.** Easing off the throttle briefly should keep it on the road. They use the existing tumble and crest-lift physics. Set `rules.minCrestLiftSpeed` per track (it already exists): the file has 28 as a placeholder. Then tune each crest's `height` so its lift speed lands at about 90% of the fastest garage car's top speed. Check the result in the validator.

### Rock tunnel (Desert)

Reuse `TunnelData` with `style: "rock"`. This tunnel is on the sweeper, not under the crossover, so make sure `inTunnel` marking works for any stretch of road between `from` and `to`, not only the lower pass.

The rock style has:
- walls `#c4613a` at ±3.7, 4.4 high
- outer walls `#b85a36` at ±(WH + 3.2), 5.6 high
- a roof `#a9502f` underneath and `#d9774a` on top
- large flattened boulders on the roof every 9 samples

Darken the cars inside, and use the motor echo, as Harbor does.

### Rules

| Rule | Change |
| --- | --- |
| `rules.laneLengthBalancePct` | **New**, an optional per-track override of `TRACK_RULES.laneLengthBalance`. Theme Park needs 6. |
| `rules.minCrestLiftSpeed` | Already exists. Desert uses it as above. |

**Why Theme Park needs a lane-length override:** with exactly one crossover, a loop that sits *inside* the rest of the lap turns the same way as the outer lap. That always makes one lane longer, here by 2 × 1.2 × 2π × 2, which is about 30 units (555.5 vs 585.7, 5.43%). The only way around it is a figure-8 where the loop sits outside the rest of the lap, which would move the carousel out of the middle. Racing is still fair: the lap-time balance is 0.35% with slope and 0.41% flat, well inside `lapTimeBalance`, because the longer lane takes the loop at a wider, faster radius. Keep the lap-time check as the fairness gate.

### Animation (Theme Park)

Add a per-frame `update(dt)` hook to the world (like `World.update`) for moving scenery. With `prefers-reduced-motion` set, skip the motion and leave everything in its first pose.

### Validator results with these files

From `checkTrack`, using the game's own code:

| Track | Lane lengths | Lap-time balance (slope) | Tightest lane radius | Grade | Crest lift | Bridge clearance | Self-clearance |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Desert | 405.0 / 405.0 | 0.36% | 6.6 / 7.2 | 18.7% | 34.0 | 2.54 | 9.6 |
| Living Room | 366.5 / 366.5 | 0.96% | 3.6 / 4.6 | 18.7% | 34.0 | 2.54 | 10.5 |
| Theme Park | 555.5 / 585.7 (override) | 0.35% | 5.2 / 3.9 | 18.7% | 34.0 | 2.54 | 11.2 |

These were run before the Desert crests existed in the loader. Once crests are in, the Desert's crest-lift value will drop to whatever the crests give, so tune it as described above.

## Desert Canyon Run

**Renders:**
- `desert-overview.png`
- `desert-arch-crest.png`: the rock outcrop crest, the arch and the crest sign
- `desert-bridge.png`: the trestle crossover
- `desert-tunnel.png`: the rock tunnel on the sweeper

**Character:** a speed track. About 63% of the lap is straight, and the hairpin (Dead Man's Bend) is the only hard braking point. The other corners are a big fast bend after the arch, the long sweeper through the tunnel, and the bottom-right corner onto the start straight. The crossing is deliberately off-center.

| Piece | Spec (map units unless noted; heights in world units) |
| --- | --- |
| Track | Shoulder `#f4e2c2`, curbs on, no barriers |
| Canyon walls | Three rings of buttes around the map (`scenery.canyon.rings`). Each butte is three stacked 7-sided prisms, slightly narrower at each layer, in the rock colors, with a lighter cap `#eca577`. Skip any butte within `clearance` + its radius of the road. See `butte` and `ring` in `buildDesert`. |
| Mesas | Two flat-topped buttes inside the course, sized by `radii` (half-sizes in map units) and `height` |
| Rock arch | Two pillars 2.4 × 6.2 × 3.0, set `span` / 2 either side of the road at `at`. Over them, a half-torus with radius `span` / 2 × scale and tube 1.45, stretched 1.6 along the road, plus rubble boulders. |
| Riverbed | A flat ribbon along `riverbed.path`, 1.8 wide, `#e2b274` |
| Cacti | Saguaros: a trunk plus one or two bent arms, `#4f9a5a`. Use the fixed positions plus a random scatter, keeping clear of the road (WH + 2.5 + radius) and of the `keepOut` rects. |
| Boulders and tumbleweeds | Random, with the same keep-outs. Tumbleweeds are small wireframe icosahedrons in `#b98a52`. |
| Diner | A building 9.6 × 3.0 × 5.6 in `#f7e1a8` with a red roof band, a window strip, a red "DINER" sign on a pole, and a water tower on four legs |
| Grandstand | The existing stand, facing the start straight |

## The Living Room

**Renders:**
- `living-overview.png`
- `living-sofa.png`: the sofa with the sleeping cat, and the coffee table
- `living-book-bridge.png`: the book ramp
- `living-tv-teddy.png`: the TV and the teddy bear

**Character:** the handling track. It has 7 corners and kinks, including the armchair S-bends and the toy box hairpin. Its tightest lane radius is 3.6, which is deliberate (`rules.minRadius` 3.5). Physics still caps it at RMIN, as on Harbor. There are no crowds or grandstands; the "audience" is the cat and the teddy bear.

**Scale:** the room is 720 × 720 map units, which is 115 world units. The floor is at y −0.25, and the rug's top (where the track sits) is at 0. Furniture is toy-scale giant: the sofa is about 17 high and the walls are 44.

**Upholstery:** build soft furniture from rounded boxes, as in `rbox`: a rounded rectangle extruded with a bevel. Use smooth shading on fabric. Give wood and plastic a slight shine.

| Piece | Spec |
| --- | --- |
| Floor | Plank texture in `floorTones`, with joints and grain lines |
| Rug | A 0.25-thick slab over `rug.rect`. Its top texture has a woven teal field, a cream border, an inner darker border, a diamond motif, and fringe on the short sides. |
| Walls | Four walls with white skirting. **Each wall hides itself while the camera is outside it**, which keeps every orbit angle open: test the camera's side against the wall's inward normal each frame. North wall: a window with a sky-and-hills picture, a white frame and mullions, mustard curtain folds, and a curtain rod. West wall: a framed race-car poster. East wall: a door with a brass knob. South wall: an outlet. |
| Sofa | Legs, a base, three seat cushions, three back cushions leaning back slightly, a back rail, rolled arms (a box plus a cylinder on top), and two throw pillows |
| Cat | Asleep on the left seat cushion, curled into a ball facing the room. Orange tabby: body ellipsoid with three stripe arcs, head, cream muzzle, pink nose, ears with pink insides, closed eyes, cream paws, and the tail wrapped around with a darker tip. |
| Coffee table | An oak top, tapered legs and a lower shelf. On top: a white mug of coffee with a handle, a magazine with a "SLOT" cover, and a remote with colored buttons. |
| Armchair | Faces west. Legs, base, seat cushion, back with a leaning back cushion, rolled arms, and a cream pillow. |
| TV | A cabinet with three doors and brass knobs. On it, a flat screen on a stand, showing the Flat Out title, facing north into the room. |
| Floor lamp | A disc base, pole, open cream shade with a warm emissive glow, a bulb, and a point light (0.55 intensity, distance 90) |
| Plant | A terracotta pot with a rim and soil, and 11 leaves on stems fanning out |
| Toy box | Yellow with a red trim band and a dark interior. The lid is hinged open at the back. Inside are a red-and-white ball and three tumbled blocks. |
| Teddy bear | Sitting on the rug facing north, legs out in front. Brown fur with a lighter tummy, muzzle, inner ears and paw pads. Shiny black eyes and nose, a little smile, and a red bow. |
| Bricks | 2 × 4 building bricks with studs, at the listed spots |

## Theme Park

**Renders:**
- `park-overview.png`
- `park-carousel.png`
- `park-coaster-over-track.png`: the coaster's loop out over the top straight
- `park-wheel-drop-tower.png`
- `park-bridge-entrance.png`: the midway bridge, food stands, entrance and balloons

**Character:** the Carousel loop is three-quarters of a circle at one radius, so you find a speed and hold it. After that come the coaster chicane, a tight corner by the drop tower, and a down-and-up dip by the bumper cars. Note the loop's arc is written as cubic curves, because the path parser doesn't take `A`.

| Piece | Spec |
| --- | --- |
| Plaza | Two paving discs under the carousel, radius 136 and 118 map units |
| Carousel | Radius 14, and the whole top turns at `spin` rad/s. It has:<br>• a cream base with steps<br>• a striped red-and-white platform rim<br>• a central column with yellow and blue stripes<br>• an open striped cone canopy, a striped valance, and alternating red and white scallops with bulbs<br>• a gold finial with a flag<br>• 20 horses on gold poles: 12 outer, 8 inner. Each horse bobs ±0.8, phase-shifted. See `horse`: body, neck, head, mane, ears, legs mid-gallop with hooves, tail and saddle. |
| Ferris wheel | At `center`, with the wheel's plane running map up and down. It has:<br>• an A-frame of four legs on a base<br>• a blue double rim, inner rings and 12 spokes per side<br>• bulbs around the rim<br>• 12 colored gondolas that stay level while the wheel turns at `spin` |
| Roller coaster | Two red tube rails along `coaster.path`, with wooden ties and white supports (skipped within WH + 1.8 of the road). The height profile is rolling hills, lifted to at least `minHeightOverTrack` (10.5) and smoothed wherever the rails pass within WH + 16 of the road. The loop out over the top straight is the point of it. A three-car train runs on it, slower uphill and faster downhill. |
| Drop tower | A red-and-white striped tower 30 high, with a yellow lit crown, a blue cap and a flag, on a round base. A yellow ring carries 16 small empty seats with harness bars (no riders). The 14 s cycle: wait 2 s, climb for 6 s (smoothstep), hang for 2 s, drop in 1.2 s with an ease-in, then a small damped bounce. |
| Bumper cars | A dark floor, a yellow rim, white posts and a striped canopy. Five cars with bumpers, poles and riders bounce off the walls. |
| Food stands | Booths with a counter and a striped awning, plus a sign facing both ways |
| Entrance | Two red pillars with yellow cone tops and flags, and a "FLAT OUT PARK" sign on both faces |
| Paths, trees, lamps, benches, balloons | At the listed spots. Keep every prop clear of the road with the same `nearTrack` check as the trees. One bench in the viewer landed on the ramp until it got that check. |
| Hedge | Rounded hedge blocks along the park edge, skipping the `gaps` and anything near the road |
| Crowds | Four grandstands: one on the start straight inside the hedge, three outside it. Standing fans (legs, shirt, head, and sometimes a cap) along the listed lines, a few rows deep, facing the park. |
| Outer trees | 170 random trees in `area`, outside the `exclude` rect |

## Menus and progression

The new tracks go after Harbor in `RACE_TRACKS` and the time-trial list. The game spec's progression stops at Harbor, so pick how these unlock (for example, one per cup won after Harbor) and note it in `docs/game-spec.md`. Add each to the menu's track art too: `src/ui/trackArt.ts` draws mini maps from the path.

## AI and medal times

The `aiSkill` and `timeTrial` values in the files are **placeholders**. They're scaled from each track's ideal lap with the demo car (Desert 17.7 s, Living Room 18.7 s, Theme Park 26.7 s), using the same ratios as Pinewood, Summit and Harbor. Tune them as in `docs/m4-notes.md`:
- AI skill gives Easy about +9.5%, Normal about +5.6% and Hard about 0% over five laps.
- Medals are bronze about 1.06×, silver about 0.99× and gold about 0.95× the ideal lap.

## Reference renders

All were taken from `reference/new-tracks-viewer.html`, with the controls hidden and both demo cars lapping. Small props in them can be a few units off from the JSON, where the JSON was tidied (bench positions, for example). The JSON is the source of truth.
