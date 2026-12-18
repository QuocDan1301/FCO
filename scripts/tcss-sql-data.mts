// Sinh hàm public.fco_tcss_data() (bảng quà Tuyển chọn siêu sao cho máy chủ) từ src/tcss-prizes.ts + src/packs.json.
// Chạy: npx tsx scripts/tcss-sql-data.mts > <file.sql>  (in ra SQL; migration 202612180005_fco_tcss.sql chứa bản sinh lúc viết).
// Định dạng phần quà phía máy chủ: { pack, count } / { bp } / { fc } / { item, count } (item: chance = Thẻ cơ hội, luck = Thẻ khí vận, badge = Huy Hiệu).
// Trọng số (TÔI CHỌN, người dùng chưa chốt tỷ lệ):
//   · Ô quà trong một bệ: gói / BP 30; FC ≥ 3.000 → 2, ≥ 2.000 → 3, ≥ 200 → 5, còn lại 10 (FC hiếm hơn).
//   · Vòng quay đặc biệt (hộp quà 10 ô): nghịch với giá gói (gói rẻ nhất 100), 20 FC → 60.
import { readFileSync } from 'node:fs';
import { TCSS_GIFTS, TCSS_MILESTONES, TCSS_ROUND, TCSS_ROUND_PRIZES, TCSS_SHOP, TCSS_TIERS, type TcssReward } from '../src/tcss-prizes';

const packs = JSON.parse(readFileSync(new URL('../src/packs.json', import.meta.url), 'utf8'));
const list: { id: string; price?: number }[] = Array.isArray(packs) ? packs : packs.packs;
const price = new Map(list.map(p => [p.id, p.price ?? 0]));
const sv = (r: TcssReward) => 'pack' in r ? { pack: r.pack, count: 1 } : 'item' in r ? { item: r.item, count: 1 } : r;
const tierWeight = (r: TcssReward) => !('fc' in r) ? 30 : r.fc >= 3000 ? 2 : r.fc >= 2000 ? 3 : r.fc >= 200 ? 5 : 10;
for (const r of [...TCSS_TIERS.flatMap(t => t.rewards), ...TCSS_GIFTS, ...TCSS_MILESTONES.flatMap(m => m.options.flat()), ...TCSS_ROUND_PRIZES.flat(), ...TCSS_SHOP.flatMap(s => s.rewards)])
  if ('pack' in r && !price.has(r.pack)) throw new Error(`Thiếu gói ${r.pack} trong src/packs.json`);
const giftPrices = TCSS_GIFTS.map(r => 'pack' in r ? price.get(r.pack)! : 0);
const cheapest = Math.min(...giftPrices.filter(p => p > 0));
const giftWeight = (r: TcssReward, k: number) => 'pack' in r ? Math.max(1, Math.round(100 * cheapest / giftPrices[k])) : 60;

const data = {
  round: TCSS_ROUND,
  tiers: TCSS_TIERS.map(t => ({ tier: t.tier, ped: t.ped, points: t.points, rewards: t.rewards.map(sv), weights: t.rewards.map(tierWeight) })),
  milestones: TCSS_MILESTONES.map(m => ({ points: m.points, once: !!m.once, options: m.options.map(o => o.map(sv)) })),
  roundPrizes: TCSS_ROUND_PRIZES.map(o => o.map(sv)),
  shop: TCSS_SHOP.map(s => ({ unlock: s.unlock, rewards: s.rewards.map(sv) })),
  gifts: TCSS_GIFTS.map(sv),
  giftWeights: TCSS_GIFTS.map(giftWeight),
};
const json = JSON.stringify(data).replace(/'/g, "''");
process.stdout.write(`-- Bảng quà (SINH bởi scripts/tcss-sql-data.mts từ src/tcss-prizes.ts — đổi quà thì chạy lại script, tạo migration mới thay hàm này).
create or replace function public.fco_tcss_data() returns jsonb language sql immutable set search_path = '' as $fn$
  select '${json}'::jsonb
$fn$;
revoke all on function public.fco_tcss_data() from public, anon, authenticated;
`);
