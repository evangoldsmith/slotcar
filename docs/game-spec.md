# Flat Out Slot Racing — game spec

Exported from the Claude Doc on Dec 14, 2026. The Claude Doc is the source of truth; re-export this file when it changes.

## Overview

Flat Out Slot Racing is a one-button 3D slot-car racer for browser and mobile: hold to accelerate, let go before corners, and carry too much speed and your car flies off the track. Version 1 grows the playable demo into a full game with three unlockable cars, a test track, three larger circuits and a championship.

**Design pillars**

- **One button, real depth.** The only input is the throttle. Skill comes from knowing each corner's limit and how your car behaves near it.
- **Readable risk.** The player can always see and feel how close they are to coming off: a corner-load meter, the tail swinging out, the motor note.
- **Toy charm.** A low-poly tabletop look, bright flat colors and little set dressing. Crashes are funny, not punishing.
- **Short sessions.** A race is 1–3 minutes. Losing time to a crash stings, but the car is back on the track in under 2 seconds.

**Platforms:** desktop and mobile browsers first, at 60 fps on a mid-range phone. A native app wrapper is a later decision (see Open questions).

**In scope for v1:** core slot-car physics, three cars with stats and color choice, a test track, three race tracks (woodland, mountain hill climb, city street circuit), quick race, time trial, a championship, AI rivals, unlocks and local save. Online play, upgrades and a track editor are out of scope for v1.

## Core mechanics

The car follows its slot exactly; the player controls only speed, and the car deslots (flies off) when cornering load stays above its grip for too long. Everything below is already working in the demo and carries over unchanged unless a car or track says otherwise.

**Throttle**

- Hold to accelerate, release to slow. Input: hold anywhere on screen, the GO button, Space, W or Up, and all work together at all times.
- Throttle ramps up over about 0.25 s and drops off in about 0.08 s, so a quick tap is a gentle nudge and a hold is full power.
- Acceleration fades toward top speed: `a = ACC × throttle × (1 − v / VMAX)`. Off throttle, the motor brakes: `−(BR + BRK × v)`, blended by the throttle amount.

**Corner load and deslotting**

- Corner load = lateral acceleration ÷ grip = `v² × curvature ÷ GRIP`. Below 1.0 the car is safe.
- Above 1.0 the car slides: a slip value builds at `(load − 1) × SLIPRATE` per second and heals at `SLIPHEAL` per second once back under. When slip passes `SLIPMAX`, the car deslots.
- The tail swings out progressively from 60% load, so the player sees the limit coming before the meter turns red.
- Curvature is smoothed along the track and capped at a minimum radius, so a kink in the geometry can never make a corner unfair.

**Deslot and respawn**

- On deslot the car is launched along its heading and outward from the corner, tumbles, bounces and stops, with a dust puff and crash sound.
- After 1.7 s a "marshal" drops it back into the slot where it left, from a standstill. The lost time is the only penalty.

**Lanes and timing**

- Every track has 2 lanes, one car per lane, and a car keeps its lane for the whole race. The lanes have different corner radii, but every track is built so a lap takes the same time in either lane (see Lane balance under Tracks).
- Laps are timed from the first throttle press. HUD shows current, last and best lap, deslot count and gap to the rival.

**Baseline tuning (demo values)**

| Parameter | Demo value | Meaning |
| --- | --- | --- |
| VMAX | 34 units/s (about 125 mph) | Top speed |
| ACC | 30 units/s² | Launch acceleration |
| BR, BRK | 9, 0.45 | Off-throttle braking |
| GRIP | 22 units/s² | Lateral load before sliding |
| SLIPRATE, SLIPMAX, SLIPHEAL | 4, 0.42, 2.0 | How long a slide lasts before a deslot |
| RMIN | 5.2 units | Tightest radius the grip model sees |
| THR\_UP, THR\_DOWN | 4, 12 per s | Throttle ramp |

The game runs at 0.8 of this pace (`PACE` in `src/sim/tuning.ts`), like slow motion: speeds × 0.8, accelerations and grip × 0.64. Speed is shown as `v × 3.7 / 0.8` mph. The simulation runs at a fixed 120 Hz step, independent of frame rate.

## Cars

Each car has three stats rated 1–10 (speed, acceleration, handling), and each stat drives one or two physics parameters, so a car's rating is exactly how it drives. The starting three trade top speed against cornering: the Civic is the safest in corners, the 911 is fastest but punishes mistakes, and the M2 sits between.

**Stat to physics mapping**

| Stat | Drives | Formula (stat S, 1–10) |
| --- | --- | --- |
| Speed | Top speed VMAX | (27.2 + 1.1 × S) × 0.8 units/s |
| Acceleration | Launch force ACC | (20.4 + 2.4 × S) × 0.64 units/s² |
| Handling | Grip GRIP and slide tolerance SLIPMAX | GRIP = (20.3 + 0.42 × S) × 0.64; SLIPMAX = 0.30 + 0.03 × S |

The formulas are anchored on the demo car (speed 5, acceleration 4, handling 4), which stays close to the demo's values before the pace is applied. They are set so each stat is worth about the same: moving one stat from 1 to 10 cuts the ideal lap by about 5% on average, checked by `npm run balance` and `tests/statBalance.test.ts`. Handling still has the extra job of slide tolerance, so it is the forgiving stat rather than the fast one. Low-handling cars also swing their tail out further, so the difference shows as well as feels.

**Starting roster** (first values; the shipped cars are in `data/cars`)

| Car | Speed | Accel | Handling | Top speed | Safe speed, radius-10 corner | Unlock |
| --- | --- | --- | --- | --- | --- | --- |
| Honda Civic Type R | 4 | 5 | 9 | 121 mph | 64 mph | Starter car |
| BMW M2 | 6 | 6 | 6 | 130 mph | 58 mph | Win the Pinewood Cup or 2,000 coins |
| Porsche 911 | 9 | 8 | 3 | 144 mph | 53 mph | Win the Summit Cup or 5,000 coins |

The garage now has eleven cars. Ratings are from `carRating`:

| Car | Speed / accel / handling | Class, rating | Coins |
| --- | --- | --- | --- |
| Honda Civic Type R | 3 / 4 / 5 | B, 438 | Starter |
| Volkswagen Bus | 3 / 2 / 4 | B, 327 | 800 |
| Mazda MX-5 | 3 / 3 / 7 | B, 462 | 1,000 |
| Toyota AE86 | 3 / 4 / 6 | B, 469 | 1,500 |
| BMW M3 | 6 / 6 / 7 | A, 681 | 2,000 |
| Ford Mustang | 8 / 6 / 4 | A, 639 | 2,500 |
| Toyota Supra | 8 / 6 / 5 | A, 674 | 3,000 |
| Nissan Skyline GT-R | 7 / 7 / 6 | A, 707 | 3,500 |
| Lamborghini Countach | 10 / 7 / 6 | S, 788 | 5,000 |
| Porsche 911 | 9 / 8 / 7 | S, 824 | 6,000 |
| Ferrari F40 | 9 / 9 / 8 | S, 882 | 8,000 |

All numbers are starting values to tune in playtests. Each car gets its own low-poly model with recognizable proportions: the Civic's hatch and big rear wing, the M2's short, wide coupe shape, the 911's sloping rear.

**Unlocks**

- Coins come from races: about 400 for a race win and 150 for a loss, plus 50 per clean lap (no deslots).
- A car unlocks by winning its cup or by buying it with coins, so a stuck player can still progress.
- Locked cars appear greyed out in the garage with their stats visible and can be driven on the test track, so the player knows what they're working toward.

**Color customization**

- Body color from a palette of 12, a stripe/accent color and a race number (1–99).
- Saved per car and shown live on a turntable in the garage.
- A few special paints (chrome, gold, a woodgrain "retro set" finish) as rewards for championship wins.

The game stays private for now and uses the real names. Before any public release the cars get made-up names with the same look (for example Type-H Hatch, Bavaria M Coupe, Stuttgart Nine).

## Test track

The Proving Ground is a small, pressure-free track, reached from the garage with one tap, where the player can drive any car, including locked ones, before choosing it for a race.

- **Layout:** a short loop of about 150 units (roughly 10 s a lap) with one of each corner type: a fast sweeper, an S-bend and one tight hairpin. That way every car's limit shows up within a lap.
- **No AI, no race:** lap times, best lap per car and the deslot count are shown, but nothing is at stake and no coins are earned.
- **Live readout:** the corner-load meter is larger here, with the car's stat card beside it, so the player learns how close each car can get to the limit.
- **Swap without leaving:** a garage button switches car or color and puts the new car back on the start line.
- **Ghost:** the best lap of the previous car is shown as a translucent ghost, so swapping from the Civic to the 911 shows exactly where each gains and loses time.
- **Setting:** a plain indoor "workbench" look (a track laid on a wooden table, a desk lamp, scattered tools). It reads as the place you try cars out, not a race venue.

## Tracks

V1 ships three race tracks that rise in difficulty: an open woodland circuit, a mountain hill climb that adds elevation, and a twisty street circuit. Each is larger than the demo (about 260 units a lap) and unlocks the next.

| Track | Setting | Lap length | Lap time (M2, approx.) | Signature features | Unlock |
| --- | --- | --- | --- | --- | --- |
| Pinewood Park | Woods and grass | \~480 units | \~30 s | Long main straight, one brake-zone hairpin, a crossover bridge over the lake | Available from the start |
| Summit Hill Climb | Mountain | \~650 units | \~45 s | Climbs and descents, switchbacks, blind crests, banked turns | Finish the Pinewood Cup |
| Harbor Street Circuit | Monaco-style city | \~700 units | \~60 s | Dozens of corners, the slowest hairpin in the game, a tunnel, a harbor chicane | Finish the Summit Cup |

### Pinewood Park

Pinewood Park is the demo track scaled up and given a proper setting: it teaches braking points without elevation tricks.

- Layout: about 1.8× the demo, with a long start/finish straight past the grandstand, flowing medium corners and one deliberate hairpin (radius 6+) as the first real "lift here" spot.
- A gentle bridge over the lake is where the track crosses itself (a figure-8 crossover). That keeps both lanes the same length and gives an early taste of elevation.
- Scenery: pines and oaks, hay bales on corner exits, a lake, campers and tents, the grandstand and start gantry.

### Summit Hill Climb

Summit Hill Climb adds height. The track zig-zags up one side of a mountain through switchbacks, runs across the summit and plunges down the other side back to the start, passing over the climb on a stone bridge near the base (the track's crossover).

- Elevation range of about 40 units, steepest slope about 12%.
- Uphill switchbacks are forgiving (gravity slows you). The descent is the challenge: speed builds on its own, so the player has to lift earlier.
- Blind crests where the car goes light, and banked switchbacks that can be taken faster than they look.
- Scenery: pine forest at the base thinning to rocks, a snow line and a weather station at the summit, cliffs on the drop side. A deslot on the drop side tumbles further down the slope (same respawn time, better crash).

**Elevation physics** (new; the demo is flat)

- **Slope:** acceleration gains `−g × sin(slope)`, with g = 30 units/s² × 0.64 for the pace (toy scale, tuned for feel).
- **Crests:** going over a rise at vertical curvature `kv` cuts grip to `GRIP × (1 − v² kv / g)`. If `v² kv / g` reaches 1, the car leaves the slot even on a straight.
- **Dips:** compressions add grip, `GRIP × (1 + v² |kv| / g)`, capped at 1.5×.
- **Banking:** a corner banked at angle φ adds `g × tan(φ)` to grip.

### Harbor Street Circuit

The Harbor Street Circuit is the final exam. It winds through a seaside city, with corners coming back to back so there is rarely time for full throttle.

- A slow hotel hairpin (radius 5.5, the tightest corner in the game), a fast tunnel that curves while you can't see the exit and runs under a street of the circuit (the track's crossover), a harbor-front chicane and a swimming-pool S-section.
- Barriers line the track. A deslot bounces off the wall instead of flying across a field, and the respawn is shorter (1.2 s) because the car never goes far.
- Scenery: pastel buildings with balconies, yachts in the harbor, flags and crowds on the barriers. The tunnel darkens the scene and adds echo to the motor.

### Tracks after Harbor

Three more tracks follow Harbor. For now each opens with a win at the track before it on Normal or Hard, the same rule as the first three; later they will join the cup system.

- **Desert Canyon Run** (after Harbor): a fast canyon run with two blind crests, a natural rock arch, a tunnel through a rock outcrop and a trestle crossover.
- **The Living Room** (after Desert): the twistiest track, laid on a rug among the furniture, with a crossover ramp resting on stacks of books.
- **Theme Park** (after the Living Room): a long loop round the carousel, under the roller coaster, past the Ferris wheel and drop tower, inside a fairground fence.

Car ratings and classes are still measured on the first three tracks only, so adding tracks does not shift them.

### Lane balance

Cars keep their lane for the whole race, so every track is built so a lap takes the same time in either lane. A plain loop can't do that: its outside lane is always one full circle longer, about 15 units a lap at the current lane spacing (the demo's lanes are 257 and 272 units).

- **A crossover on every track.** The track passes over itself once, making a figure-8. Each lane then has as many inside corners as outside ones, and both lanes come out the same length. Pinewood crosses on the lake bridge, Summit where the descent passes over the climb, Harbor where a street runs over the tunnel.
- **Paired corners.** A tight corner one way is matched by a similar one the other way, so neither lane gets all the slow inside lines.
- **Checked automatically.** `validate-track` requires the two lane lengths to be within 0.5%, then simulates an ideal lap in each lane with the same car: the lap times must also be within 0.5%. A track that fails is not merged.

### Track data format

Every track is a JSON file, so new tracks need no code changes:

```json
{
  "id": "pinewood-park",
  "name": "Pinewood Park",
  "theme": "woods",
  "points": [[-40, 0, 24, 0], [0, 0, 27, 0]],
  "width": 4.8,
  "lanes": [1.2, -1.2],
  "rMin": 5.2,
  "laps": 5,
  "props": [{ "type": "grandstand", "at": 0.05, "side": "outer", "offset": 9 }],
  "aiSkill": { "easy": 0.77, "normal": 0.873, "hard": 0.9 },
  "cupSkill": { "low": 0.942, "high": 0.985 }
}
```

Each point is `[x, elevation, z, bank in degrees]`, joined by a closed Catmull-Rom spline. A `validate-track` script checks every lane before a track is accepted: minimum radius, clearance between parts of the track, maximum slope and crest severity. This is the same check that found the demo's 0.8-radius hairpin.

## Game modes, progression and AI

Every race is two cars, one per lane, over several laps, as in real slot racing. Cars keep their lane for the whole race, and each track is built so neither lane is faster (see Lane balance under Tracks).

**Modes**

| Mode | What happens | Rewards |
| --- | --- | --- |
| Cup | Three four-car races against the same three rivals, one on each of the cup's tracks, at class B, A or S. Most points wins (see Cups). | Coins by place; winning opens the next cup level and the cup's tracks |
| Quick race | One race: pick track, car, lane, rival, laps (3 / 5 / 10) and difficulty | Coins |
| Time trial | Solo laps against your ghost, with bronze / silver / gold target times per track | Coins for each new medal |
| Test track | Free driving at the Proving Ground (see Test track) | None |
| Grand Championship | Later: after every cup: one race on each track against the hardest rival | Special paints |

**Cups**

- Two cups of three tracks each: the **Pinecone Cup** (Pinewood Park, Summit Hill Climb, Harbor Street Circuit) and the **Carousel Cup** (Desert Canyon Run, The Living Room, Theme Park). Each runs at class B, A and S; the player enters with an owned car of that class.
- Four drivers: the player, always in lane 1, and three rivals drawn for the cup and kept for all three races. Rivals are named after racing legends (Max Firstappen, Ayrton Sennett and friends), have 5, 4 and 2 stars of skill, and drive a car of the cup's class with a small build tweak (short gears, grip tyres and so on). No rival is painted close to the player's color.
- Three races of 3 laps, one on each of the cup's tracks. Nobody is knocked out. Each race pays 10 / 6 / 3 / 1 points for 1st to 4th.
- **Catch-up (your cup races only):** each rival's pace follows its own gap to you. Within 1 s nothing changes. Beyond that a rival eases off by 4% of its pace per extra second (at most 6%) when you are behind, or speeds up the same way (at most 4%) when you are ahead, blending in at 5% per second. Measured with `npm run catchup`: one off at equal pace leaves you about 3.6 s behind the best rival without catch-up and about 1.6 s with it. All `CATCH_UP_*` values are in `src/sim/tuning.ts`.
- Most points after three races wins the cup. A tie goes to whoever finished higher in the last race. The top three stand on the podium and get gold, silver and bronze trophies.
- After a race the player sees that race's result first: place, points, race time, best lap and the finishing order. After a few seconds it turns to the cup standings, which lead on to the next track. Both can be opened from the tabs at the top.
- Coins by place (1600 for a win down to 300), times 1.5 at class A and 2 at class S.
- Unlocks come only from winning: a win opens the next class of the same cup, Pinecone B opens Carousel B, and a win opens any of the cup's tracks not yet open in quick race and time trial.
- Cup data lives in `data/cups.json`; logic in `src/sim/cup/` and `src/progress/cupRules.ts`.

**AI rivals**

- Rivals drive with exactly the same physics and car stats as the player. They follow a precomputed speed profile for their lane (the fastest safe speed at each point, with braking zones worked backwards) scaled by a skill factor.
- Quick-race difficulty, per track in `aiSkill` and calibrated with `npm run difficulty` so every track has the same gaps. The rival's mean lap over 3 laps compared to the ideal lap for its car:
  - **Easy:** about 30% slower. It also makes mistakes: at each corner a 2.5% chance it overcooks it at 1.3× the safe speed, so it flies off now and then (rarely on Pinewood, whose corners are gentle; about once a race on Summit). Meant to be beatable by a new player who comes off three or four times.
  - **Normal:** about 15% slower.
  - **Hard:** the expert driver, at about the ideal lap.
- Cup rivals use the track's separate `cupSkill` range, so tuning quick race leaves cups alone. It is calibrated with `npm run difficulty -- --calibrate-cup 22 13`: `low` is 22% and `high` 13% over the ideal lap. Star levels sit between them (`starSkill` in `data/cups.json`): 1 star about +21%, 3 stars about +16% (quick-race normal), 5 stars about +12%. Plain `npm run difficulty` prints where the cup sits.
- Each rival has a personality (`src/sim/ai.ts`, values in `tuning.ts`):
  - **Steady** plans corners at 88% of grip instead of 92%. About 1% slower over a lap and never comes off.
  - **Balanced** drives the plain speed profile and pushes about 1 corner in 80 (1.2%). It comes off in about 3–15% of races.
  - **Aggressive** plans corners at 98% of grip and pushes 8% of corners. About 1.5% quicker over a lap than balanced; it flies off in about half of 3-lap races.
  - A pushed corner is aimed at 101–106% of the full safe speed whatever the rival's skill, so pushing is a real risk for slow and fast rivals alike.
  - Head to head at equal skill, aggressive beats balanced about 50–60% of the time, and balanced beats steady about 70%.
  - Cup rivals have a fixed personality in `data/cups.json`, shown as a tag on the drivers screen. A quick-race rival rolls one per race: steady or balanced on easy, any of the three on normal. Hard is the expert driver.
- No rubber-banding outside cups: times stay honest, so a ghost or leaderboard means something.

## Controls, camera, HUD and menus

The throttle is the only driving input. Everything else is a menu or camera choice, so the game plays the same with a thumb, a mouse or one key.

**Controls**

- Throttle: hold anywhere on screen, the GO button, Space, W or Up. All of them work together at all times.
- Camera: C or the camera button. Pause: Esc, P or the pause button. Restart: R (outside cups).
- Android phones buzz on a deslot. iOS Safari has no vibration support, so it gets a screen shake only.

**Start lights**

Each race starts with three red lights, then green. Throttle before green is a jump start and adds a 1 s penalty, a fitting test for a one-button game.

**Camera**

Cars on the track are half the size of their models, and every camera sits close to match (see `docs/small-cars-notes.md`).

- Follow (default): behind and above the car, looking ahead so corners are visible in time. On the mountain it tilts with the slope.
- Chase: low and close, for speed.
- Table: the whole track from above, like standing over a real slot-car set. It fits the track to the screen, and on the street circuit it shows a sector at a time.

**HUD**

- Top left: lap (for example 3/5), current lap time, best and last lap, gap to the rival (+/− seconds).
- Bottom left: speed in mph and the corner-load meter (green, yellow, red, shaking while sliding).
- Bottom right: the GO button. Top right: camera, sound and pause.
- Results screen: finishing order, race time, gap, clean laps and coins earned.

**Menus**

From the title screen the player picks Cup, Quick race, Time trial or Garage. Every race path runs track → car and color → race → results, and the garage leads straight to the test track.

Screen flow: Title screen → Main menu → Cup / Quick race / Time trial / Garage. Cup, Quick race and Time trial → Choose track → Car and color → Race (start lights, then 5 laps) → Results → back to the menu (rematch, next rival or menu). Garage → Test track (try any car, even locked).

## Art and audio direction

The game should look like a slot-car set come to life: chunky low-poly cars and props, flat bright colors and soft shadows, built from simple shapes in code rather than imported models.

**Visual rules**

- Flat-shaded materials, no textures except small canvas-drawn decals (race numbers, checkers, signs).
- Each track has its own palette: Pinewood = greens and warm wood; Summit = blue-grey rock, pine and snow white; Harbor = pastel facades and deep sea blue.
- The track itself looks like a toy: dark grey plastic, silver braids beside each slot, a light plastic border and red-and-white curbs on corners.
- Cars stay recognizable at small size: exaggerated wheels, a big wing or roofline that identifies each model, and a race number on top.
- The rounded Fredoka typeface and chunky cream HUD cards from the demo carry across all menus.

**Audio**

- Motor: a synthesized electric whine whose pitch follows speed, louder on throttle. Each car gets a different base pitch and timbre (Civic higher and buzzier, 911 deeper).
- Effects: deslot crash and tumble, marshal drop-back clunk, start-light beeps, lap chime, crowd cheer on a win.
- Ambience per track: birds and wind at Pinewood, gusts at the summit, gulls, harbor and crowd in the city, plus echo in the tunnel.
- Short menu music loop. Sound starts on the first tap (browser rule) and has a mute toggle remembered between visits.

## Technical architecture and repo layout

The game becomes a TypeScript + Vite project using three.js, with the simulation kept completely separate from rendering. That split lets physics, AI and track checks run in plain unit tests without a browser.

**Stack**

| Piece | Choice | Why |
| --- | --- | --- |
| Language and build | TypeScript, Vite | Fast dev server, simple static build |
| 3D | three.js, pinned version from npm | What the demo uses; mature, mobile-friendly |
| Tests | Vitest (sim, AI, tracks), Playwright (smoke test of a race) | Sim tests run in milliseconds |
| CI | GitHub Actions: typecheck, tests, `validate-track` on every track | A bad track can't be merged |
| Hosting | GitHub Pages or Vercel, as a static site | Free, one URL to share |
| Save data | localStorage with a `version` field and a migrate step | Enough for v1; no server |

**Rules for the code**

- `sim/` never imports three.js. It owns cars, lanes, physics, AI and timing, and runs at a fixed 120 Hz step.
- The sim is deterministic: the same car, track and throttle inputs always give the same lap time. Ghosts and replays are then just recorded throttle inputs.
- Cars, tracks, rivals and cups are JSON in `data/`. Adding content should not need code.
- `render/` reads sim state each frame and draws it. It never changes the sim.

**Repo layout**

```
flat-out/
  CLAUDE.md            conventions and commands for Claude Code
  index.html
  src/
    main.ts            boot, screen state machine
    sim/               physics.ts, lane.ts, car.ts, ai.ts, timing.ts
    render/            scene.ts, trackMesh.ts, carModels/, scenery/, camera.ts
    ui/                hud.ts, menus/, garage/
    audio/             motor.ts, sfx.ts
    save/              storage.ts, migrations.ts
  data/
    cars/              civic-type-r.json, m2.json, 911.json
    tracks/            proving-ground.json, pinewood-park.json, ...
    rivals.json, cups.json
  tools/
    validate-track.ts  min radius, clearance, slope and crest checks
  tests/
```

**Migrating the demo**

1. Move the single-file demo into the layout above with identical behavior: same track, physics values and look.
2. Add a deterministic sim test that drives a scripted lap and pins the lap time, so later refactors can't silently change the feel.
3. Only then move cars and tracks into JSON and start on new features.

`CLAUDE.md` should list the commands (dev, test, validate, build), the `sim/`-never-imports-three rule and where tuning values live.

## Milestones

The work runs in seven milestones, each ending with something playable. Porting the demo comes first so every later change can be checked against a known-good feel.

1. **M0 · Port the demo (next step).** TypeScript + Vite repo with the same feel as the demo, plus a deterministic lap-time test. Done when: the repo build plays identically to the demo.
2. **M1 · Cars and garage.** Car JSON and stat mapping, Civic / M2 / 911 models, color picker, Proving Ground test track with ghost. Done when: all three cars feel clearly different on the test track.
3. **M2 · Pinewood Park and racing.** Track JSON pipeline and validate-track with the lane-balance check, woods scenery, crossover bridge, start lights. Done when: a 5-lap race plays from start lights to results, and both lanes are equally fast.
4. **M3 · Summit Hill Climb.** Slope, crest and banking physics, mountain scenery, a follow camera that tilts with the road. Done when: crests and descents feel readable and fair in playtests.
5. **M4 · Harbor Street Circuit.** City scenery, barriers with a short respawn, tunnel lighting and echo. Done when: a clean lap is hard but every corner is learnable.
6. **M5 · Modes and progression.** Cups and rival ladders, quick race, time trial, coins, unlocks, save data. Done when: a new player can progress from the Civic to the 911.
7. **M6 · Polish and launch.** Menus, audio per car and track, 60 fps on a mid-range phone, hosting. Done when: the game is live at a public URL.

Each track milestone adds one new physics idea (none, then elevation, then barriers), so problems stay easy to trace.

## Future additions (nice to have)

Two larger features are planned for after v1: online multiplayer rooms and a full parts-and-livery workshop. Neither is scheduled, but v1 is built so both can be added later without a rewrite.

### Online multiplayer

One player creates a room with a password, a friend joins from their own device, and they race head to head, one car per lane.

- **Rooms:** the host names the room and sets a password, then picks the track, laps and lanes. The guest enters the room name and password to join, then both pick a car and wait at the start lights.
- **Server:** a small realtime server (WebSockets) holds rooms, checks passwords and relays each player's throttle input as it happens.
- **Why it stays cheap later:** the sim is deterministic and driven only by throttle input, so devices send just a stream of throttle values, not car positions. Each device replays the other player's inputs, and the server runs its own copy of the race to confirm the result.
- **Lag:** a short fixed input delay (about 50–100 ms) keeps both devices in step. If an input arrives late, the rival's car is eased to its correct spot instead of jumping.
- **What v1 must protect:** keep `sim/` free of rendering and randomness, and keep throttle input the only thing that changes a race. Then multiplayer is new code (server, room screens, network layer) rather than a refactor of the game.

### Car parts, upgrades and livery

The garage grows into a workshop where coins buy parts for each car. Every part has a trade-off, so building a car is a choice about how you want it to drive, not just a climb to "more power".

| Part | Options (examples) | Pro | Con |
| --- | --- | --- | --- |
| Engine | Sport, Race | Higher top speed and acceleration | Power arrives more sharply, so a light tap gives more throttle |
| Gearing | Short, Long | Short: quicker launch out of corners | Short: lower top speed. Long: the reverse |
| Tires | Soft, Hard | Soft: more grip | Soft: grip fades over a long race. Hard: consistent but less grip |
| Suspension | Stiff, Soft | Stiff: more grip on flat corners | Stiff: goes light sooner over crests (Summit) |
| Weight reduction | Stage 1, Stage 2 | Faster acceleration and braking | Expensive; less stable over crests |
| Traction magnet | Weak, Strong | Holds the car in the slot: much more grip | Magnet drag lowers top speed |

- **How parts work:** each part shifts the car's speed, acceleration and handling stats, or one physics value directly (grip, slide tolerance, throttle ramp). Parts are capped so every car keeps its character: a fully built 911 still handles worse than a fully built Civic.
- **Garage view:** stat bars show before and after for a part before you buy it, and any part can be tried on the test track first.
- **Livery:** beyond body color, buy decals (stripes, flames, made-up sponsor logos), two-tone paint, wheel colors and number styles. Saved per car.
- **Coins:** parts and livery are the main coin sink. Race payouts will need rebalancing so a car can be fully built in a reasonable number of races. Parts sell back for 50%.
- **Data:** parts live in `data/parts/` as JSON like cars and tracks, so new parts need no code.

## Open questions and suggestions

Three decisions still shape later work. The biggest is where the game ships, because that decides how audio, vibration and saves are built.

**Open questions**

- [ ] **Where it ships.** Web only, or also iOS and Android by wrapping the web build (for example with Capacitor)? Wrapping changes how audio, vibration and saves work.
- [ ] **Money.** Free, a one-off price, or free with paid cosmetic paints? This decides whether coins are only earned or can also be bought.
- [ ] **Difficulty.** Fixed rival ladders in cups, or a difficulty choice that scales them?

**Suggestions**

- **Local two-player.** Each player holds one half of the screen, or one key each on a keyboard. This is the most authentic slot-car experience, and two-lane races already support it. Strong candidate for v1.1.
- **Ghost leaderboards.** Upload best-lap throttle inputs per track and car, then race other people's ghosts. Possible because the sim is deterministic; needs a small backend.
- **Track editor.** A visual editor on top of the track JSON and `validate-track`, for player-made tracks.
- **Lane changers.** Digital slot sets let cars switch lanes at crossover pieces, but that needs a second input, so it doesn't fit the one-button rule for now.
- **Night race.** A lit-up night version of the Harbor Street Circuit as a late unlock.
