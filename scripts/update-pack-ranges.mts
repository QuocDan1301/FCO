import { readFileSync, writeFileSync } from 'node:fs';
import { customPack, defaultPacks, fixedLevel, ovr, packOdds, TIERS } from '../src/game.ts';
import type { CustomPackData, Pack, Tier } from '../src/game.ts';
import { SEASON_OVR_BOOST } from '../src/season-ovr.ts';
import { marketBase } from './price-base.ts';

// Chạy: npx tsx scripts/update-pack-ranges.mts [--price]
// Cập nhật khoảng OVR (range) của mọi gói trong src/packs.json và gói gốc trong src/game.ts theo OVR hiện tại — chạy sau khi đổi OVR cầu thủ
// (src/season-ovr.ts). --price: tính lại giá gói gốc của các mùa trong SEASON_OVR_BOOST ≈ 4,45% giá +1 trung bình (không hạ dưới giá cũ).
const rangeOf = (pack: Pack) => {
  const { pool, levels } = packOdds(pack);
  if (!pool.length) return '';
  const at = (r: (typeof pool)[number], level: number) => ovr({ playerId: r.player.id, level: fixedLevel(pack, r.player) ?? level });
  return `${Math.min(...pool.map(r => at(r, levels[0].level)))}–${Math.max(...pool.map(r => at(r, levels[levels.length - 1].level)))}`;
};
const path = new URL('../src/packs.json', import.meta.url), raw = readFileSync(path, 'utf8');
const data = JSON.parse(raw) as { packs: CustomPackData[] };
let n = 0;
for (const pack of data.packs) {
  if (pack.voucher) continue;
  const range = rangeOf(customPack(pack));
  if (range !== pack.range) { pack.range = range; n++; }
}
writeFileSync(path, JSON.stringify(data, null, 2) + (raw.endsWith('\n') ? '\n' : ''));
console.log(`src/packs.json: ${n} / ${data.packs.length} gói đổi khoảng OVR`);

const gamePath = new URL('../src/game.ts', import.meta.url);
let src = readFileSync(gamePath, 'utf8'), m = 0;
for (const pack of defaultPacks) {
  const tier = TIERS[pack.weights.indexOf(100)] as Tier, range = rangeOf(pack);
  const start = src.indexOf(`  { id: '${pack.id}', name: '`, src.indexOf('export const defaultPacks')), end = src.indexOf('\n', start);
  if (start < 0 || !range) continue;
  let line = src.slice(start, end);
  const old = line;
  if (range !== pack.range) line = line.replace(`range: '${pack.range}'`, `range: '${range}'`);
  if (process.argv.includes('--price') && SEASON_OVR_BOOST[tier]) {
    const price = marketBase(tier) * .0445, step = 10 ** (Math.floor(Math.log10(price)) - 2);
    line = line.replace(/price: \d+/, `price: ${Math.max(pack.price, Math.round(price / step) * step)}`);
  }
  if (line !== old) { src = src.slice(0, start) + line + src.slice(end); m++; console.log(pack.id, old.match(/price: \d+/)![0], '→', line.match(/price: \d+/)![0], '|', pack.range, '→', range); }
}
writeFileSync(gamePath, src);
console.log(`src/game.ts: ${m} gói gốc`);
