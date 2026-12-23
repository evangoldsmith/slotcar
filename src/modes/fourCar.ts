// Who and what is in a four-car race: four slots on a track's usual road, and
// either three AI rivals or three more people.

import { getCar } from '../sim/cars';
import { classOf, classRival } from '../sim/carClass';
import type { Difficulty, Personality } from '../sim/ai';
import type { CarDefinition, CarPaint } from '../sim/carStats';
import type { GroupDriver } from '../sim/groupRace';
import type { TrackDefinition } from '../sim/track';
import { AI_EASY_MISTAKE_CHANCE, AI_START_SKILL } from '../sim/tuning';

/** Four slots spread evenly over the 4.8-wide road every track has, units from its center. */
const FOUR_LANES = [1.8, 0.6, -0.6, -1.8] as const;
export const FOUR_CAR_LANES = FOUR_LANES.length;

export const fourCarTrack = (track: TrackDefinition): TrackDefinition => ({
  ...track,
  laneOffsets: FOUR_LANES,
});

/** A track without its own rival settings (the demo circuit) gets the standard rival throughout. */
function rivalDriver(
  track: TrackDefinition,
  difficulty: Difficulty,
  personality: Personality,
): GroupDriver {
  const skill = track.kind === 'path' ? track.data.aiSkill : null;
  if (skill && difficulty === 'hard') return { type: 'expert', slip: skill.hard };
  return {
    type: 'ai',
    skill: skill && difficulty !== 'hard' ? skill[difficulty] : AI_START_SKILL,
    personality,
    mistakeChance: skill && difficulty === 'easy' ? AI_EASY_MISTAKE_CHANCE : 0,
  };
}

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
  track: TrackDefinition,
  car: CarDefinition,
  paint: CarPaint,
  lane: number,
  difficulty: Difficulty,
): GroupEntry[] {
  const colors = otherColors(paint);
  const rivals = RIVAL_LOOKS.filter((id) => id !== car.id)
    .slice(0, RIVAL_STYLES.length)
    .map((id, i): GroupEntry => {
      const look = getCar(id);
      return {
        name: look.shortName,
        car: classRival(look, classOf(car), track.id),
        paint: { ...look.defaultPaint, body: colors[i] },
        driver: rivalDriver(track, difficulty, RIVAL_STYLES[i]),
      };
    });
  rivals.splice(lane, 0, { name: 'You', car, paint, driver: { type: 'person' } });
  return rivals;
}
