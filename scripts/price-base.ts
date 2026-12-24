import { readFileSync } from 'node:fs';
import { players } from '../src/game.ts';
import { isCustomCard } from '../src/custom-cards.ts';

/** Giá chuẩn +1 trung bình của một mùa (src/player-prices.json, không tính thẻ riêng sự kiện Tạo thẻ). */
export function marketBase(tier: string) {
  const { players: prices } = JSON.parse(readFileSync(new URL('../src/player-prices.json', import.meta.url), 'utf8')) as { players: Record<string, number[]> };
  const list = players.filter(p => p.tier === tier && !isCustomCard(p.id)).map(p => prices[p.id][0]);
  return list.reduce((a, b) => a + b, 0) / list.length;
}
