// Short texts about what the player owns and has to earn: a car's price, a
// locked track's condition, coin amounts and medals, and the coin balance
// badge with its gold coin. Shared by the menus, the garage and the results card.

import type { Difficulty } from '../sim/ai';
import type { CarDefinition } from '../sim/carStats';
import type { TrackDefinition } from '../sim/track';
import { unlockRuleFor, type Medal } from '../progress/progression';
import type { Progress } from '../progress/progress';

export const formatCoins = (coins: number) => coins.toLocaleString('en-US') + ' coins';

/**
 * The coin balance: a gold coin drawn in CSS, then the amount, without the
 * word "coins" if `numberOnly`. Read out as "N coins".
 */
export function coinBadge(tag: 'p' | 'span', coins: number, numberOnly = false): HTMLElement {
  const badge = document.createElement(tag);
  badge.className = 'coin-badge';
  badge.setAttribute('aria-label', formatCoins(coins));
  const coin = document.createElement('span');
  coin.className = 'coin';
  coin.setAttribute('aria-hidden', 'true');
  badge.append(coin, numberOnly ? coins.toLocaleString('en-US') : formatCoins(coins));
  return badge;
}

const DIFFICULTY_FLOOR: Record<Difficulty, string> = {
  easy: 'any rival',
  normal: 'Normal or Hard',
  hard: 'Hard',
};

export const MEDAL_ICONS: Record<Medal, string> = { bronze: '🥉', silver: '🥈', gold: '🥇' };
export const MEDAL_NAMES: Record<Medal, string> = {
  bronze: 'Bronze',
  silver: 'Silver',
  gold: 'Gold',
};

/** How a locked track opens, e.g. "Win a race at Pinewood Park (Normal or Hard)". */
export function trackUnlockText(
  track: TrackDefinition,
  tracks: readonly TrackDefinition[],
): string {
  const rule = unlockRuleFor(track.id);
  if (!rule) return '';
  const name = tracks.find((t) => t.id === rule.winOn)?.name ?? rule.winOn;
  return `Win a race at ${name} (${DIFFICULTY_FLOOR[rule.minDifficulty]})`;
}

/** The car's status: starter, owned, or its price. */
export function carStatusText(car: CarDefinition, progress: Progress): string {
  if (car.unlock.type === 'starter') return 'Starter car';
  if (progress.ownsCar(car)) return 'Owned';
  return `Buy for ${formatCoins(progress.price(car) ?? 0)}`;
}
