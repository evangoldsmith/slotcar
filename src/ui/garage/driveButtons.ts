// The garage's Test drive and Race buttons. Race turns into the buy button for a
// car you don't own, or says what it still takes to get it. Both tabs have a
// pair, so each pair can come and go with its tab.

import type { CarDefinition } from '../../sim/carStats';
import type { Progress } from '../../progress/progress';
import { classLockText } from '../classBadge';
import { button, element } from '../menuKit';
import { formatCoins } from '../unlocks';

export interface DriveButtons {
  readonly root: HTMLElement;
  update(car: CarDefinition, progress: Progress): void;
}

/** `race` races an owned car, and buys one that isn't. */
export function createDriveButtons(testDrive: () => void, race: () => void): DriveButtons {
  const root = element('div', 'garage-drive');
  const raceButton = button('', 'garage-btn race', race);
  root.append(button('Test drive', 'garage-btn', testDrive), raceButton);
  return {
    root,
    update(car, progress) {
      const owned = progress.ownsCar(car);
      const price = progress.price(car) ?? 0;
      const short = price - progress.coins;
      const lock = classLockText(car, progress);
      const forSale = !owned && lock === null && short <= 0;
      raceButton.classList.toggle('buy', !owned);
      raceButton.disabled = !owned && !forSale;
      if (owned) raceButton.textContent = 'Race';
      else if (forSale) raceButton.textContent = `Buy · ${price.toLocaleString('en-US')}`;
      else raceButton.textContent = lock ?? `Need ${short.toLocaleString('en-US')}`;
      if (forSale) raceButton.setAttribute('aria-label', `Buy for ${formatCoins(price)}`);
      else raceButton.removeAttribute('aria-label');
    },
  };
}
