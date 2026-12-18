# Car parts notes

What was built for car parts and the Workshop garage, and the choices made on the way.

## Rules

- Six slots: engine, gearbox, tires, suspension, weight, aero. Parts are in `data/parts.json`, checked by `parsePartsCatalog` in `src/sim/parts.ts`.
- Every part trades stat points (speed, acceleration, handling). A build may add at most **+3 net** (`buildPointLimit`). The limit uses the raw sum, so a gain that is clamped at 10 still counts.
- Parts belong to one car. Buying a part fits it at once. Owned parts can be swapped back and forth for free; Stock is always available.
- Parts can be bought only for an owned car. Any build, even an unbought one, can be tried on the test track.

## How a build reaches the race

- `carWithBuild(car, build)` returns an ordinary `CarDefinition` with new stats, the physics from `carPhysics`, and a `build` field. The sim, AI and ghosts don't know about parts.
- `main.ts` fits the player's build when a race, time trial or test drive starts. Menus and the AI rival use stock cars.
- Time-trial bests and ghost laps keep the build they were set with (`TrialBest.build`, and the ghost's car definition). Nothing shows it yet.

## Save data

- Version 3 adds `parts: { [carId]: { owned: string[], fitted: { [slot]: partId } } }`. Migration 2 → 3 starts it empty.
- When the save is read, unknown parts are dropped, and fitted parts the player doesn't own are ignored.

## Garage

- `src/ui/garage.ts` holds the state; `garagePanels.ts` builds the car cards, the stats card, and the Paint and Parts panels. The slot icons are in `partIcons.ts`, and the styles in `garage.css`.
- Layout: the car list on the left, the 3D turntable with the stats card below it in the middle, and the panel on the right. On phones these stack into one column. Only the inner boxes scroll, never a panel over the WebGL canvas.
- Picking a part previews it: on the stats card (green for gains, red for losses, with the build-point pips) and on the model.
- Drag the stage to turn the car. The automatic spin comes back after 1.5 s.
- Part looks (`src/render/carModels/partLooks.ts`):
  - Coilovers lower the body and Soft and raised lifts it.
  - Big wing adds a GT wing in the accent color.
  - Low-drag kit adds a front lip.
  - The other parts don't change the look.

## Not done yet

- Cosmetic "Looks" parts (body kit, exhaust, livery). Their icons are drawn in the mockup canvas.
- Showing the build next to a best time or ghost.
