// Prints how much each car stat is worth: the ideal lap time on every race
// track as one stat moves from 1 to 10 with the others held at the demo car's
// values, the seconds gained per point, and each garage car's rating and class.
// Run with `npm run balance` after changing stat tuning.

import { carRating, classForRating, idealTrackLap } from '../src/sim/carClass';
import type { CarStats } from '../src/sim/carStats';
import { GARAGE_CARS } from '../src/sim/cars';
import { RACE_TRACKS } from '../src/sim/tracks';

const ANCHOR: CarStats = { speed: 5, acceleration: 4, handling: 4 };
const STATS = ['speed', 'acceleration', 'handling'] as const;
const LOW = 1;
const HIGH = 10;

const pad = (text: string | number, width: number) => String(text).padStart(width);

console.log(
  `Ideal lap, seconds, one stat ${LOW} -> ${HIGH} (others at ${JSON.stringify(ANCHOR)})\n`,
);
console.log(pad('track', 24) + STATS.map((s) => pad(s, 22)).join(''));
const totals = { speed: 0, acceleration: 0, handling: 0 };
for (const track of RACE_TRACKS) {
  const cells = STATS.map((stat) => {
    const low = idealTrackLap({ ...ANCHOR, [stat]: LOW }, track.id);
    const high = idealTrackLap({ ...ANCHOR, [stat]: HIGH }, track.id);
    const gain = (low - high) / low;
    totals[stat] += gain;
    return pad(`${low.toFixed(2)}->${high.toFixed(2)} ${(gain * 100).toFixed(1)}%`, 22);
  });
  console.log(pad(track.id, 24) + cells.join(''));
}
console.log(
  pad('mean gain', 24) +
    STATS.map((s) => pad(`${((totals[s] / RACE_TRACKS.length) * 100).toFixed(1)}%`, 22)).join(''),
);

console.log('\nGarage cars');
for (const car of GARAGE_CARS) {
  const rating = carRating(car.stats);
  const { speed, acceleration, handling } = car.stats;
  console.log(
    `${pad(car.id, 14)}  ${speed}/${acceleration}/${handling}  rating ${rating}  class ${classForRating(rating).id}`,
  );
}
