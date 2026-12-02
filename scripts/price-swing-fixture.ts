// Bộ số để so giá dao động (priceSwing / priceSwingMin) của game với máy chủ (supabase/tests/fco-price-swing.pglite.mjs).
// Chạy: npx tsx scripts/price-swing-fixture.ts <ra.json>
import { writeFileSync, readFileSync } from 'node:fs';
import { MAX_LEVEL, players } from '../src/game.ts';
import { FLAT_PRICE } from '../src/group-price.ts';
import { PRICE_EPOCH, PRICE_PERIOD_MS, PRICE_SWING_MIN_PERCENT, PRICE_SWING_PERCENT, fixedPricePlayers, priceAt } from '../src/market.ts';

const table: Record<string, (number | null)[]> = JSON.parse(readFileSync('src/player-prices.json', 'utf8')).players;
const periods = [0, 1, 7, 50, 1000];
const at = (period: number) => PRICE_EPOCH + period * PRICE_PERIOD_MS + 1000;
// [id, mức, kỳ, giá chuẩn, giá game]
const rows: number[][] = [];
for (const p of players) for (let level = 1; level <= MAX_LEVEL; level++) {
  const base = table[p.id]?.[level - 1];
  if (!base || base === FLAT_PRICE || fixedPricePlayers.has(p.id)) continue;
  for (const period of periods) rows.push([p.id, level, period, base, priceAt({ playerId: p.id, level }, at(period))!]);
}
// Mẫu thẻ cho fco_inv_price đầy đủ (cả thẻ giá cố định), chỉ thẻ có đủ giá mọi mức.
const sample = players.filter((p, i) => i % 40 === 0 && (table[p.id] ?? []).length === MAX_LEVEL && table[p.id].every(v => v !== null))
  .map(p => ({ id: p.id, name: p.name, prices: table[p.id] as number[], fixed: fixedPricePlayers.has(p.id),
    expect: periods.map(period => Array.from({ length: MAX_LEVEL }, (_, l) => priceAt({ playerId: p.id, level: l + 1 }, at(period)))) }));
const rules = { priceSwing: PRICE_SWING_PERCENT, priceSwingMin: PRICE_SWING_MIN_PERCENT, priceEpoch: PRICE_EPOCH, pricePeriodMs: PRICE_PERIOD_MS, flatPrice: FLAT_PRICE };
writeFileSync(process.argv[2], JSON.stringify({ rules, periods, rows, sample }));
console.log(rows.length, 'giá,', sample.length, 'thẻ mẫu');
