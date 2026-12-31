# Tuning guide

How to change the way the game plays: which number to edit, what it does, and which command shows the effect.

- Physics and rival numbers are in `src/sim/tuning.ts`. Each has a comment with its unit.
- Cars, parts, classes, cups, coins and per-track settings are JSON files in `data/`.
- Values quoted here were correct when this was written. The files are the truth.

## The routine

1. Run `npm run dev` and leave it open. The page reloads when you save a file.
2. Change **one thing** at a time.
3. Run the tool that measures it (table below), then drive it.
4. Run `npm test`. Some tests pin lap times and will fail on purpose: see [When tests fail](#when-tests-fail).

For quick testing, the debug menu (bug button on the title; add `?testing` to the address on the live site) has Autopilot, Race speed, Rival info, coins and unlocks. `?track=harbor-street-circuit&laps=1` in the address forces a track and a short race.

## Which knob do I want?

| It feels like… | Change | Check with |
| --- | --- | --- |
| Everything is too fast or slow | `PACE` | driving, `npm run balance` |
| Fast cars are too far ahead of slow ones | the three `*_PER_POINT` values, together | `npm run balance` |
| One car is too strong | `stats` in `data/cars/<car>.json` | `npm run balance` |
| Corners are too slippery or too easy, for every car | `GRIP_BASE` | driving |
| Cars fly off too suddenly | `SLIP_LIMIT_BASE`, `SLIP_GROWTH_RATE` | driving |
| Quick race is too hard or easy | `aiSkill` in each track, or `--calibrate` | `npm run difficulty` |
| Cups are too hard or easy | `cupSkill` in each track, or `--calibrate-cup` | `npm run difficulty` |
| Cup rivals stay too close or run away | `CATCH_UP_*` | `npm run catchup` |
| Rivals crash too much or too little | `AI_EASY_MISTAKES_PER_LAP`, `AI_*_PUSH_CHANCE` | `npm run offs` |
| Medals are too hard or easy | `timeTrial` in each track | driving a time trial |
| Crashes look wrong | `DESLOT_*`, `TUMBLE_*` | driving |

## Speed and handling

All in `src/sim/tuning.ts`.

### Every car at once

| Value | Now | What it does |
| --- | --- | --- |
| `PACE` | 0.8 | Overall speed. Works like slow motion, so corners need the same braking, and medals, rivals and the mph display follow by themselves. 1 is the speed before the cars shrank. |
| `GRIP_BASE` | 16.646 | Cornering grip. Higher means faster corners. |
| `SLIP_LIMIT_BASE` | 0.21 | How far a car may slide before it leaves the slot. Higher forgives more. |
| `SLIP_GROWTH_RATE` | 3 | How fast a slide builds when you are over the limit. Lower gives more time to lift off. |
| `SLIP_SETTLE_RATE` | 8 | How strongly a slide levels out and holds. Higher allows more speed in a slide. 0 is off: a slide grows until you lift or fly off. |
| `SLIDE_DRAG` | 20 | How much speed a slide scrubs off. |
| `LIFT_OFF_BRAKING` | 1.8 | How hard the car slows when you let go. |

Leave the `* PACE` and `* PACE ** 2` parts of a line alone. Edit only the plain number.

### How much the car stats matter

Each stat runs from 1 to 10 and works as *base + per point × stat*. A smaller "per point" value brings slow and fast cars closer.

| Value | Now | Stat |
| --- | --- | --- |
| `TOP_SPEED_PER_POINT` | 0.99 | Speed |
| `LAUNCH_ACCELERATION_PER_POINT` | 1.44 | Acceleration |
| `GRIP_PER_POINT` | 0.3444 | Handling |

Change all three by the same share. If you cut only one, that stat stops being worth buying.

### What to expect

Measured for the slowest and fastest garage cars. "Lap" is the ideal lap averaged over the six tracks.

| Change | Civic top speed, lap | F40 top speed, lap |
| --- | --- | --- |
| Now | 22.0, 27.7 s | 26.7, 24.3 s |
| `PACE` 0.7 | 19.2, 31.5 s | 23.4, 27.5 s |
| `PACE` 0.9 | 24.7, 24.8 s | 30.1, 21.8 s |
| All three per-point values × 0.7 | 21.2, 28.5 s | 24.6, 25.7 s |
| `GRIP_BASE` 18 | 22.0, 27.2 s | 26.7, 23.8 s |
| `SLIP_SETTLE_RATE` 6 | 22.0, 28.6 s | 26.7, 25.2 s |

Top speed is in units per second; the HUD shows about 4.6 mph for each at the current pace. That mph rate rises as `PACE` falls, so the display hardly changes with `PACE`.

### Trying it live: the driving physics panel

In the debug menu, switch **Driving physics** on and start a race. A panel of sliders appears over the track, and a change applies to every car at once, mid-corner included.

- Sliders are percentages of the game's own values. **Reset** puts every slider back. Pressing a slider's value puts just that one back.
- Once the values in `tuning.ts` change, sliders saved from before are dropped, as they would count twice.
- **Lifts** counts how often you let go of the gas each lap, and the bar above it shows how much of the allowed slide you are using.
- **Restart** starts the race over. Rivals plan their speeds when a race starts, so do this after a big change.
- **Copy** copies the changed values, named after their constants in `tuning.ts`. A `×` line means multiply both constants by it.

For fewer taps per turn, these matter most:

| Slider | Constant | What it does |
| --- | --- | --- |
| Slides settle | `SLIP_SETTLE_RATE` | A slide levels out instead of growing until the car flies off. |
| Sliding slows the car | `SLIDE_DRAG` | A slide scrubs off speed, so the gas can stay on. Too high and a turn needs no lift at all. |
| Grip | `GRIP_*` | Less grip means more sliding. |
| Slide before flying off | `SLIP_LIMIT_*` | How big a slide is safe. |

The panel changes only your own browser. While any value differs from the game's, races pay no coins and laps earn no medals or records; cups still count. Turning the switch off goes back to the real game and keeps your values for next time.

## Cars, parts and classes

- **A car:** `stats` in `data/cars/<car>.json`, whole numbers from 1 to 10. Its price is under `unlock`.
- **A part:** `effect` and `price` in `data/parts.json`. `upgradeLimit` is how many upgrades a car can take.
- **Classes:** `data/classes.json`. A car's class comes from its rating, which is worked out from its ideal laps.
  - `maxRating` is the highest rating in the class (B 530, A 735).
  - `paceCar` is the car rivals drive in that class. It also sets the class's medal times.

After changing stats or a per-point value, look at the car list at the end of `npm run balance`. If a car has changed class by accident, move `maxRating`.

## Rivals

### Quick race

Each track has its own setting in `data/tracks/<track>.json`:

```json
"aiSkill": { "easy": 0.694, "normal": 0.793, "hard": 0.894 }
```

- `easy` and `normal` are the share of the safe speed the rival aims for. A change of 0.01 is worth roughly 1 to 1.5% of a lap.
- `hard` is a different, expert driver. Its number is how much of its sliding limit it uses, from 0 to 1.
- On easy, rivals also make mistakes: `AI_EASY_MISTAKES_PER_LAP` (0.055 per rival, the same on every track) in `tuning.ts`.

Don't tune eighteen numbers by hand. Let the tool find them: see [`--calibrate`](#npm-run-difficulty).

### Driving styles

In `tuning.ts`. Easy rivals are steady or balanced; normal adds aggressive. Each cup rival has a fixed style in `data/cups.json`.

| Style | Values | Now |
| --- | --- | --- |
| Steady: slower, never off | `AI_STEADY_GRIP_SHARE` | 0.87 |
| Balanced: rarely off | `AI_BALANCED_PUSH_CHANCE` | 0.012 per corner |
| Aggressive: faster, off more | `AI_AGGRESSIVE_GRIP_SHARE`, `AI_AGGRESSIVE_PUSH_CHANCE` | 0.98, 0.05 per corner |

Raise a grip share to make that style faster. Raise a push chance to make it fly off more. Stay under 1.0 for grip shares, or the rival goes off at most corners.

### Cups

| Value | Where | What it does |
| --- | --- | --- |
| `cupSkill` `low`, `high` | each track | The skill range for cup rivals on that track. |
| `starSkill` | `data/cups.json` | Where each star level sits in that range, from 1 to 5 stars. 0 is `low`, 1 is `high`; 5 stars is 1.1, just past `high`. |
| `rivalStars` | `data/cups.json` | How many stars each of the three rivals gets, best first. |
| `points` | `data/cups.json` | Points for 1st to 4th in each race. |
| `coins` | `data/cups.json` | Coins for 1st to 4th in the cup, before the class multiplier (`classCoinScale`). |

To make cups easier overall, lower `cupSkill` on every track with `--calibrate-cup`. To make only one rival easier, lower its number in `rivalStars`.

### Cup catch-up

In cups, each rival's pace follows its own gap to you. In `tuning.ts`:

| Value | Now | What it does |
| --- | --- | --- |
| `CATCH_UP_DEAD_ZONE` | 1.0 s | No help until the gap is bigger than this. |
| `CATCH_UP_PER_SECOND` | 0.04 | How much help for each extra second. |
| `CATCH_UP_MAX_SLOWER` | 0.06 | Most a rival slows down when you are behind. |
| `CATCH_UP_MAX_FASTER` | 0.04 | Most a rival speeds up when you are ahead. |
| `CATCH_UP_EASE` | 0.05 | How quickly the change comes in. |

Leave `CATCH_UP_SPEED_CAP` at 1. Above that, rivals who are behind take corners too fast and fly off.

## Medals and coins

`timeTrial` in each track is a multiple of the ideal lap of the class's pace car, so it follows any speed change:

```json
"timeTrial": { "bronze": 1.14, "silver": 1.03, "gold": 0.975 }
```

A higher number is easier. Below 1 is possible because a player's car can beat the pace car, and because a short slide past the steady limit is quicker than the ideal lap allows. Keep gold below silver and silver below bronze, or the game won't load.

Race coins, medal coins and the order tracks open in are in `data/progression.json`. Cup coins are in `data/cups.json`.

## Crashes

In `tuning.ts`, under "deslot, tumble and respawn".

| Value | Now | What it does |
| --- | --- | --- |
| `DESLOT_FORWARD_SHARE` | 0.5 | How far forward a car is thrown. |
| `DESLOT_OUTWARD_SHARE` | 0.27 | How far out of the corner it is thrown. |
| `DESLOT_UP_SPEED`, `DESLOT_UP_PER_SPEED` | 1.8, 0.1 | How high it goes. |
| `TUMBLE_GRAVITY` | 17 | How fast it comes down. |
| `BOUNCE_VERTICAL_RESTITUTION` | 0.35 | How bouncy landings are. |
| `TUMBLE_GROUND_FRICTION` | 6 | How soon it stops sliding. |
| `RESPAWN_DELAY` | 1.7 s | Time until it is back on the track. This is the real cost of a crash. |

## The tools

"Ideal lap" means the fastest lap the physics allows: every corner in the biggest slide the car can hold, with perfect braking. A near-perfect driver is about 2.5% slower. The tools measure against it, so results stay comparable when the cars change.

Arguments go after `--`, as in `npm run difficulty -- 12`.

### `npm run balance`

Shows how much each stat is worth, and every garage car's rating and class. Changes nothing.

```
               mean gain                  8.3%                  7.3%                  9.3%

  civic-type-r  3/4/5  rating 410  class B
```

- **Mean gain:** how much faster a lap gets when that stat goes from 1 to 10. The columns are speed, acceleration and handling.
- **Good:** the three are close together. A test wants each between 4% and 10%, and the largest under 1.3 times the smallest.
- **One too low?** Raise that stat's per-point value a little and run it again.

### `npm run difficulty`

Runs many quick races on every track and shows how far each rival is from the ideal lap. Takes about half a minute. Changes nothing unless you calibrate.

```bash
npm run difficulty
```

Fewer races (quicker, rougher), or another class:

```bash
npm run difficulty -- 12
```

```bash
npm run difficulty -- 24 S
```

Reading a cell: `26.78s / +30.1% / 0.67` is the average lap, 30.1% slower than the ideal lap, with 0.67 crashes per race for that one rival. The last lines show the averages and the cup rivals.

The averages over 12 races when this was written: easy +36.0%, normal +19.7%, hard +4.0%.

**To set the difficulty**, give the percentages you want for easy, normal and hard:

```bash
npm run difficulty -- --calibrate 36 20 4
```

This finds the right `aiSkill` for every track and **writes it into the track files**. It takes under a minute. Higher percentages mean slower rivals. Leave out the third number to keep hard as it is.

**For cups**, give the percentages for the weakest and strongest end of the range (now about 28 and 19):

```bash
npm run difficulty -- --calibrate-cup 28 19
```

Run the plain command afterwards to check. `git diff data/tracks` shows what changed, and this undoes it, along with any other unsaved change to the track files:

```bash
git checkout data/tracks
```

### `npm run catchup`

Shows what cup catch-up does. A robot player drives four-car cup races a bit slower or faster than the best rival, with catch-up off and on. Changes nothing.

```
 player pace  offs          wins        points       gap to best    rival offs
         95%     0       0% / 0%     1.9 / 1.8     5.77s / 3.01s   0.03 / 0.03
        105%     1     39% / 44%     6.8 / 7.2    0.19s / -0.10s   0.03 / 0.00
```

Each pair is catch-up off, then on.

- **Points:** average cup points per race.
- **Gap to best:** seconds you finish behind the best rival. Negative means ahead.
- **Good:** gaps shrink, a clearly slower player still loses, a clearly faster one still wins, and rival offs hardly change.
- **Rival offs much higher with it on?** Catch-up is pushing rivals too hard. Lower `CATCH_UP_MAX_FASTER`.

`npm run catchup -- 12` runs more races per track for steadier numbers.

### `npm run offs`

Counts how often the three rivals crash in real four-car races: quick race at each difficulty, and cups. Changes nothing.

```bash
npm run offs -- 8 B
```

That is 8 races per track in class B, about half a minute. Leave out the class for all three. Easy should show about 1 crash a race between the three rivals, normal under 0.5, cups under 0.3 and hard none.

### `npm run validate-tracks`

Checks each track file: fair lanes, corner sizes, bridge height and room for scenery. Run it after editing a track's shape or `crossover` height.

## When tests fail

Several tests pin exact lap times, so nobody changes the feel by accident. After a change you meant to make:

1. Update the automatic ones:

   ```bash
   npx vitest run -u
   ```

2. Run `npm test`. What still fails has its numbers written by hand. Copy in the new value from the failure message:

   | File | Pins |
   | --- | --- |
   | `tests/pinewoodTrack.test.ts`, `harborTrack.test.ts`, `newTracks.test.ts`, `summitTrack.test.ts` | ideal laps |
   | `tests/cars.test.ts` | top speeds and the demo car's values |
   | `tests/e2e/smoke.spec.ts` | Pinewood's medal times on screen (`npm run test:e2e`) |

3. Some tests check a rule, not a number. Read these before changing them, as the failure may be a real problem:

   | File | Rule |
   | --- | --- |
   | `tests/statBalance.test.ts` | the three stats are worth about the same |
   | `tests/difficulty.test.ts` | easy, normal and hard are at least 8% apart |
   | `tests/carFeel.test.ts` | low-handling cars punish mistakes more |
   | `tests/tumble.test.ts` | crashed cars don't sink into the ground or float |

4. Say in the commit what you changed and why.

Players' saved best laps stay when you change the speed. If the cars get much slower, old bests can't be beaten; `src/save/migrations.ts` shows how version 7 cleared them.

## Recipes

**Slow everything down by 10%.** Multiply `PACE` by 0.9 (0.8 → 0.72). Then `npm run difficulty` to confirm the percentages barely moved.

**Bring S cars closer to B cars.** Multiply all three per-point values by 0.9. Run `npm run balance`, fix `maxRating` if a car changed class, then `npm run difficulty`.

**Make quick race easier.** `npm run difficulty -- --calibrate 40 23` and drive it.

**Make one track easier.** Lower only that track's `aiSkill`, by 0.02 at a time.
