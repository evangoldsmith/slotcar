// PROTOTYPE: who and what is in a four-car race on Pinewood Park: four slots on
// the usual road, cars at half size so they fit, and either three AI rivals or
// three more people.

import { getCar } from '../sim/cars';
import { classOf, classRival } from '../sim/carClass';
import type { Difficulty, Personality } from '../sim/ai';
import type { CarDefinition, CarPaint } from '../sim/carStats';
import type { GroupDriver } from '../sim/groupRace';
import type { TrackDefinition } from '../sim/track';
import { pinewoodPark } from '../sim/tracks/pinewoodPark';
import { AI_EASY_MISTAKE_CHANCE } from '../sim/tuning';

/** The only track with four slots while this is a prototype. */
export const FOUR_CAR_TRACK_ID = pinewoodPark.id;
/** Four evenly spaced slots on the 4.8-wide road, half the usual 2.4 apart, units. */
const FOUR_LANES = [1.8, 0.6, -0.6, -1.8] as const;
/** The cars' size, as the slots are half as far apart. */
export const FOUR_CAR_SIZE = 0.5;
export const FOUR_CAR_LANES = FOUR_LANES.length;

export const fourCarTrack = (): TrackDefinition => ({ ...pinewoodPark, laneOffsets: FOUR_LANES });

export interface GroupEntry {
  name: string;
  car: CarDefinition;
  paint: CarPaint;
  driver: GroupDriver;
}

/** Colors for the other three cars, skipping one like the player's. */
const OTHER_COLORS = ['#ff4d4d', '#3a7bff', '#ffd23f', '#7bd389'];
/** Which cars the AI rivals look like, and how each takes its corners. */
const RIVAL_LOOKS = ['m3', 'mx5', '911', 'gtr'];
const RIVAL_STYLES: readonly Personality[] = ['steady', 'balanced', 'aggressive'];

const otherColors = (paint: CarPaint) => OTHER_COLORS.filter((color) => color !== paint.body);

/** Four people in the player's car, one color each, so only the lanes differ. */
export function peopleEntries(car: CarDefinition, paint: CarPaint): GroupEntry[] {
  const colors = [paint.body, ...otherColors(paint)];
  return FOUR_LANES.map((_, i) => ({
    name: `Player ${i + 1}`,
    car,
    paint: { ...paint, body: colors[i], number: i + 1 },
    driver: { type: 'person' },
  }));
}

/** The player in their lane, and a rival of each driving style in the others, in pace cars of the player's class. */
export function rivalEntries(
  car: CarDefinition,
  paint: CarPaint,
  lane: number,
  difficulty: Difficulty,
): GroupEntry[] {
  const skill = pinewoodPark.data.aiSkill;
  const colors = otherColors(paint);
  const rivals = RIVAL_LOOKS.filter((id) => id !== car.id)
    .slice(0, RIVAL_STYLES.length)
    .map((id, i): GroupEntry => {
      const look = getCar(id);
      return {
        name: look.shortName,
        car: classRival(look, classOf(car), FOUR_CAR_TRACK_ID),
        paint: { ...look.defaultPaint, body: colors[i] },
        driver:
          difficulty === 'hard'
            ? { type: 'expert', slip: skill.hard }
            : {
                type: 'ai',
                skill: skill[difficulty],
                personality: RIVAL_STYLES[i],
                mistakeChance: difficulty === 'easy' ? AI_EASY_MISTAKE_CHANCE : 0,
              },
      };
    });
  rivals.splice(lane, 0, { name: 'You', car, paint, driver: { type: 'person' } });
  return rivals;
}
