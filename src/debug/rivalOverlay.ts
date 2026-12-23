// Shows what the AI rivals are up to during a race: their driving style, how
// hard they are trying, whether catch-up is changing their pace, and the gap.

import { gapBetween, type GroupRace } from '../sim/groupRace';
import type { Race } from '../sim/race';
import { gapToRival } from '../sim/standings';
import { element } from '../ui/menuKit';

const percent = (share: number) => `${(share * 100).toFixed(1)}%`;

const signed = (share: number) => `${share >= 0 ? '+' : ''}${percent(share)}`;
const gapText = (gap: number | null) =>
  gap === null ? 'gap –' : `you are ${Math.abs(gap).toFixed(2)} s ${gap <= 0 ? 'ahead' : 'behind'}`;

/** One line per AI car of a four-car race. */
function groupLines(race: GroupRace): string[] | null {
  const person = race.racers.find(({ driver }) => driver.type === 'person');
  const lines = race.racers.flatMap((racer) =>
    racer.ai && person
      ? [
          `${racer.car.definition.shortName}, ${racer.ai.personality}: skill ${percent(racer.ai.skill)}, ` +
            `catch-up ${signed(racer.ai.pace - 1)}, ${gapText(gapBetween(person, racer))}`,
        ]
      : [],
  );
  return lines.length > 0 ? lines : null;
}

/** The overlay's lines for a race, or null when no AI is driving. */
export function rivalLines(race: Race | GroupRace): string[] | null {
  if ('racers' in race) return groupLines(race);
  const { rival, rivalDriver, standings } = race;
  if (!rival || !rivalDriver) return null;
  const gap = gapToRival(standings);
  return [
    `Rival: ${rival.definition.shortName}, ${rivalDriver.personality}`,
    `skill ${percent(rivalDriver.skill)} (base ${percent(rivalDriver.baseSkill)})`,
    `catch-up ${signed(rivalDriver.pace - 1)}`,
    rivalDriver.push > 1 ? `pushing +${percent(rivalDriver.push - 1)}` : 'not pushing',
    `offs ${race.timing.cars.rival.deslots}`,
    gapText(gap),
  ];
}

export interface RivalOverlay {
  /** Shows this race's rival, or hides the overlay when there is no race to show. */
  update(race: Race | GroupRace | null): void;
}

export function createRivalOverlay(): RivalOverlay {
  const root = element('div', 'debug-rival');
  return {
    update(race) {
      const lines = race && rivalLines(race);
      if (!lines) {
        if (root.isConnected) root.remove();
        return;
      }
      if (!root.isConnected) document.body.append(root);
      const text = lines.join('\n');
      if (root.textContent !== text) root.textContent = text;
    },
  };
}
