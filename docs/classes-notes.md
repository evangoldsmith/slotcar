# Car classes notes

Three new cars, a rating for every car, classes B, A and S, and class stages that open the next class's cars.

## Cars

| Car | Model | Speed / Accel / Handling | Rating | Class | Price |
| --- | --- | --- | --- | --- | --- |
| Honda Civic Type R | `civic` | 3 / 4 / 8 | 641 | B | starter |
| Mazda MX-5 | `miata` | 2 / 3 / 9 | 637 | B | 1,000 |
| BMW M3 | `m3` | 6 / 6 / 7 | 698 | A | 2,000 |
| Nissan Skyline GT-R | `skyline` | 8 / 8 / 6 | 704 | A | 3,000 |
| Porsche 911 | `911` | 10 / 8 / 6 (was 10 / 9 / 6) | 731 | S | 5,000 |
| Ferrari F40 | `f40` | 10 / 10 / 6 | 756 | S | 8,000 |

- The MX-5 has less speed than the Civic but more handling. It ends up about as quick.
- The GT-R trades the M3's handling for speed and acceleration.
- The 911 lost a point of acceleration, so the F40 is the fastest car.
- Models are in `src/render/carModels/` (`miata.ts`, `skyline.ts`, `f40.ts`) and icons in `src/ui/images/cars/`. The icons for the other three cars were re-rendered at the same scale.
- Engine sounds reuse the existing engines: inline four for the MX-5, straight six for the GT-R and the V8 for the F40.

## Rating

`carRating(stats)` in `src/sim/carClass.ts`:

1. Take the ideal lap time for the stats on every lane of the three race tracks (`idealLapTime` with hills and crests). This is the fastest lap the physics allows.
2. Average the laps per second over the tracks.
3. Place that on a scale where a car with every stat at 1 rates 100 and a car with every stat at 10 rates 999.

The rating follows the physics, so it counts what wins races. Handling is worth much more than top speed on these twisty tracks. A car with parts is rated on its built stats.

## Classes

Classes are set in `data/classes.json`:

| Class | Ratings | Pace car (rival stats) |
| --- | --- | --- |
| B | up to 669 | 5 / 4 / 4 (the old rival) |
| A | 670 to 717 | 7 / 5 / 4 |
| S | 718 and up | 8 / 7 / 4 |

- **Class of a car:** worked out from its rating, with the parts fitted. Upgrading a car can move it up a class.
- **Rival:** in a one-player race the rival drives the pace car of your car's class, with the old rival's look. The B pace car is the old rival, so B races are unchanged. The A and S pace cars were picked to sit at the same share of their class's pace. A test (`tests/carClass.test.ts`) checks the rival stays about as far behind a typical car in every class, on every track.
- **Medal times:** each track's JSON holds the class B times. Class A and S times are scaled by how much faster their pace car laps that track, rounded to 0.1 s. Pinewood: B 15.5 / 16.2 / 17.3, A 15.2 / 15.9 / 17.0, S 15.0 / 15.6 / 16.7. Medals are still one set per track.

### Pace cars per track

A track can have its own pace car for any class, under `trackPaceCars` in `data/classes.json`:

```json
"trackPaceCars": {
  "harbor-street-circuit": { "S": { "speed": 9, "acceleration": 7, "handling": 4 } }
}
```

That pace car replaces the class default on that track only. It sets the rival's stats there and scales that track's A and S medal times. Class B medal times always stay as written in the track's JSON. Classes or tracks left out use the defaults. Keys starting with `_` are notes. An unknown track or class, or a stat outside 1 to 10, stops the game loading with a message.

## Class stages

- Win a race on all three tracks (Normal or Hard) in a car of a class to complete that class's stage. The rule is `classStage` in `data/progression.json`.
- Completing a stage opens the next class's cars for purchase. Class B is open from the start.
- A win counts for the class the car raced in, parts included. So a built-up B car that races as class A counts toward the A stage. A completed higher stage also opens the classes below it.
- Save data version 4 adds `classWins` (per class, the stage tracks won). Old saves start with no stage won, and cars already owned are kept.
- The Settings "Unlock all" testing button also completes every stage.

## To look at next

Parts can move a car's rating a long way. The +3 limit counts stat points, but trading speed for handling costs no points and is worth a lot of rating. The best legal Civic build rates 769, which is class S and above a stock F40. Dynamic classes keep races fair, since that Civic races the S rival. A rating-based build limit (for example, at most +40 rating from parts) would keep cars nearer their stock class.
