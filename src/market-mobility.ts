import { getPlayer, ovr } from './game';
import type { Card } from './game';
import { playerStats } from './player-stats';

export function marketMobility(card: Pick<Card, 'playerId' | 'level'>) {
  // Use the same level-adjusted component stats as PlayerDetail, not the
  // summary pace average and not the player's unenhanced OVR.
  const stats = playerStats(getPlayer(card), ovr(card));
  return {
    speed: stats.find(s => s.name === 'Tốc độ')?.value ?? null,
    acceleration: stats.find(s => s.name === 'Tăng tốc')?.value ?? null,
  };
}

export function compareMobilityValues(a: number | null, b: number | null, descending: boolean) {
  if (a === null) return b === null ? 0 : 1;
  if (b === null) return -1;
  return descending ? b - a : a - b;
}
