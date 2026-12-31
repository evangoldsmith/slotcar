# Garage notes: the workbench

The garage is a workbench: the chosen car on a cutting mat, the other cars on a shelf, paint pots in front. It replaced the turntable, which the cup's "Choose your car" screen still uses (`src/render/garageScene.ts`).

## Where things are

| File | Job |
| --- | --- |
| `src/render/workbench/` | The 3D scene. It says where the parts, pots and shelf cars are on screen |
| `src/ui/garage/garage.ts` | The screen's state, and which piece goes where |
| `src/ui/garage/garageLayout.ts` | The placement math, tested in `tests/garageLayout.test.ts` |
| `src/ui/garage/carPanel.ts` | Car card: name, class and rating, stat blocks |
| `src/ui/garage/partsView.ts` | Labels, their lines, and the red drawer |
| `src/ui/garage/paintView.ts`, `shelfView.ts` | Pots, tabs and number; the shelf |
| `src/ui/garage/driveButtons.ts` | Test drive, and Race or the buy button |

`main.ts` builds the scene the first time the garage opens and keeps it.

## Window shapes

`data-shape` on `#garage` picks the layout. The CSS and the 3D camera must agree, so it follows the scene's rule (taller than wide), not a media query.

- **wide**: the design at 1280 × 668.
- **tall**: phones, the design at 390 × 844. Under 760 px high (a phone browser with its bars showing) the controls get lower (`short`).
- **side**: a phone held sideways, 500 px high or less. The parts drawer stands on the right, the labels are icons, and the car moves over to stand clear of the drawer.

Labels are placed from where the parts rest once the camera has stopped, so they don't move while it does. Only the lines' ends follow the car.

## Choices

- Opening a slot shows the part that is fitted. The mockup starts on the first upgrade, which would show stats the car doesn't have.
- The top speed and corner speed left the card, as in the mockup. They are still there on hover.
- The number by a label's icon is the upgrade fitted there, 1 or 2.
- The class note is left out of Parts in low windows, where it would cover the car. It is always in Paint.
- The bench and wall are wider than in the handoff, so a phone held sideways doesn't see past them.
