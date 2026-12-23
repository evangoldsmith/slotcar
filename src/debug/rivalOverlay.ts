// Shows what the AI rival is up to during a race: its driving style, how hard
// it is trying, whether catch-up is changing its pace, and the gap.

import type { Race } from '../sim/race';
import { gapToRival } from '../sim/standings';
import { element } from '../ui/menuKit';

const percent = (share: number) => `${(share * 100).toFixed(1)}%`;

/** The overlay's lines for a race, or null when no AI is driving. */
export function rivalLines(race: Race): string[] | null {
  const { rival, rivalDriver, standings } = race;
  if (!rival || !rivalDriver) return null;
  const gap = gapToRival(standings);
  const change = rivalDriver.pace - 1;
  return [
    `Rival: ${rival.definition.shortName}, ${rivalDriver.personality}`,
    `skill ${percent(rivalDriver.skill)} (base ${percent(rivalDriver.baseSkill)})`,
    `catch-up ${change >= 0 ? '+' : ''}${percent(change)}`,
    rivalDriver.push > 1 ? `pushing +${percent(rivalDriver.push - 1)}` : 'not pushing',
    `offs ${race.timing.cars.rival.deslots}`,
    gap === null
      ? 'gap –'
      : `you are ${Math.abs(gap).toFixed(2)} s ${gap <= 0 ? 'ahead' : 'behind'}`,
  ];
}

export interface RivalOverlay {
  /** Shows this race's rival, or hides the overlay when there is no race to show. */
  update(race: Race | null): void;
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
