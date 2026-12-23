# Detailed track graphics

The six race tracks with textured roads and ground, bigger crowds and far more scenery. Graphics only: race logic, track geometry, tuning and track data are unchanged. This is a trial on its own branch; see [Cost](#cost) before merging it.

## Light and full

The scenery is built at one of two levels, `detail` in `src/render/graphics.ts`. **Light** has thinner crowds and grass, smaller textures and shorter drawing distances for small things. Both graphics modes use it. To see **full**, open the debug menu, Scenery detail, Full. Builders read the level with `byDetail(full, light)` from `src/render/detail.ts`.

## Cost

One frame at the start line with four cars, shadows included:

| Track                 | Quality: calls, old → light | Triangles, old → light (full) | Performance: calls, old → light | Triangles, old → light |
| --------------------- | --------------------------- | ----------------------------- | ------------------------------- | ---------------------- |
| Pinewood Park         | 430 → 658                   | 288k → 699k (1,035k)          | 230 → 449                       | 175k → 457k            |
| Summit Hill Climb     | 425 → 710                   | 414k → 701k (1,012k)          | 197 → 461                       | 317k → 470k            |
| Harbor Street Circuit | 256 → 440                   | 347k → 757k (969k)            | 129 → 301                       | 231k → 505k            |
| Desert Canyon Run     | 140 → 487                   | 329k → 757k (1,183k)          | 82 → 299                        | 197k → 425k            |
| The Living Room       | 334 → 264                   | 231k → 350k (499k)            | 86 → 130                        | 130k → 176k            |
| Theme Park            | 1,139 → 677                 | 538k → 810k (1,043k)          | 157 → 379                       | 296k → 473k            |

**Frame rates have not been measured on a real graphics card or phone.** The goal is a steady 60 in Quality on a laptop and no visible stutter in Performance on a recent phone. If it falls short, change these in order and measure after each:

1. `LIGHT_SHARE` in `scenery/fans.ts` (crowd) and `scenery/groundCover.ts` (plants).
2. The second number in `NEAR_REACH` (`fans.ts`), `BLADE_REACH` and `SMALL_REACH` (`groundCover.ts`): how far off detailed fans, grass and small plants are drawn.
3. `rows` and `crowdShare` in each environment's `TRACKSIDE`. These change both levels.
4. `DETAIL_REACH` in `scenery/outskirts.ts`: trees, parked cars and roof clutter around Harbor.
5. What casts shadows. In Quality mode all of it is drawn a second time every frame.

## How it works

Paths are under `src/render/` unless they say otherwise.

- **Road.** `trackMesh.ts` draws the road, curbs, border and verge as wide textured strips (`profileStrip` in `ribbons.ts`) instead of stacks of thin ribbons, which smooths the edges. The start gantry is in `gantry.ts`.
- **Textures.** Everything in `textures/` is painted on canvases from seeded noise, once, then kept.
- **Finding room.** `src/sim/site.ts` maps which ground is free, and `src/sim/trackside.ts` places crowds, boards, tire walls and stalls on it. Both are seeded. The race doesn't read them.
- **Many copies.** `addCopies` in `scenery/instances.ts` draws copies split into squares of ground, so squares out of view are skipped. `chunks.ts` does the same for big merged meshes.
- **Crowds.** `scenery/fans.ts` moves the fans on the graphics chip. Near squares use the detailed person, far ones a simple one.

## Traps

- **Upward faces are lit to about 1.4 times their color.** Ground colors are painted darker than they should look.
- **Never share a material between instanced meshes with and without instance colors.** In three.js r149 the ones without turn black.
- **Near and far versions must measure distance the same way,** and the lower limit must stay `-Infinity`, or crowds vanish beside the car.
- **Don't put `reach` or `from` on anything that casts shadows.** The shadow pass would use the hidden count.
- **Never pass a negative step to `world.update`.** An error in one animation stops the whole draw loop.
- **New scenery must ask `site` for room** (`isFree`, `roadDistance`, then `claim`), or it can land on the road.
- **Keep the start gantry's height.** Follow passes over it and Chase passes under it.
- **Free scenes with `disposeObject`.** Instanced copies hold buffers of their own, which it also frees.
- **The table view's camera flies through Desert's canyon walls.** They hide their inside faces (`seeThroughInside`) so the road stays in view. The arch, tunnel rock and ridge are drawn on both sides, because some of their faces point inward.
