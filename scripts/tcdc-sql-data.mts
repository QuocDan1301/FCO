// Sinh phần dữ liệu cho migration Thăng cấp đỉnh cao (202612240012_fco_tcdc.sql) từ scripts/data/tcdc-rewards.json + src/packs.json + src/game.ts:
//   · hàm public.fco_tcdc_data()  — quà 8 ô × 8 cấp, quà lên cấp, quà ngày, mốc, Shop, hộp quà (kèm trọng số vòng quay)
//   · danh sách fco_tcdc_draft_pool — DỰNG TỪ LUẬT CỦA GAME (mùa → cấp thẻ), không chép bảng sự kiện cũ (tests/tcdc.test.ts so khớp)
// Chạy: npx tsx scripts/tcdc-sql-data.mts > <file>. Định dạng quà: { pack, count } / { bp } / { fc } / { item, count }.
import { readFileSync } from 'node:fs';
import { players } from '../src/game';
import { isCustomCard } from '../src/custom-cards';
import { DCSS_DRAFT } from '../src/dcss-play';
const json = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), 'utf8'));
const price = new Map<string, number>(json('../src/packs.json').packs.map((p: any) => [p.id, p.price ?? 0]));
const src = json('./data/tcdc-rewards.json');
type R = Record<string, any>;
const sv = (r: R): R => { if (r.pack) { if (!price.has(r.pack)) throw new Error('thieu goi ' + r.pack); return { pack: r.pack, count: 1 }; } return r.item ? { item: r.item, count: 1 } : r; };
const list = (l: R[]) => l.map(sv);
// Vòng quay: trọng số nghịch với giá gói (gói rẻ nhất 100), 20 FC → 60 (như Tuyển chọn siêu sao).
const cheap = Math.min(...src.gifts.filter((g: R) => g.pack).map((g: R) => price.get(g.pack)!));
const data = {
  round: src.round, levels: src.levels,
  ring: src.ring.map((lv: R[]) => lv.map(s => ({ points: s.points, reward: sv(s.rewards[0]) }))),
  stage: Object.fromEntries(src.stage.map((s: R) => [s.level, list(s.rewards)])),
  daily: src.daily.map(list),
  milestones: src.milestones.map((m: R) => ({ points: m.points, once: m.once, options: m.options.map(list) })),
  shop: src.shop.map((s: R) => ({ rounds: s.rounds, rewards: list(s.rewards) })),
  gifts: src.gifts.map(sv), giftWeights: src.gifts.map((g: R) => g.pack ? Math.max(1, Math.round(100 * cheap / price.get(g.pack)!)) : 60),
};
const levels: Record<string, number> = { ...DCSS_DRAFT.levels, el: 1 };
const runs: [number, number, number][] = [];
for (const p of players.filter(p => !isCustomCard(p.id) && levels[p.tier] !== undefined).sort((a, b) => a.id - b.id)) {
  const last = runs.at(-1), lv = levels[p.tier];
  if (last && last[1] === p.id - 1 && last[2] === lv) last[1] = p.id; else runs.push([p.id, p.id, lv]);
}
console.log(`-- Bảng quà (SINH bởi scripts/tcdc-sql-data.mts — đổi quà thì chạy lại script, tạo migration mới thay hàm này).
create or replace function public.fco_tcdc_data() returns jsonb language sql immutable set search_path = '' as $fn$
  select '${JSON.stringify(data).replace(/'/g, "''")}'::jsonb
$fn$;
revoke all on function public.fco_tcdc_data() from public, anon, authenticated;

-- Danh sách Tuyển chọn (SINH từ luật mùa + cấp thẻ của game): (id đầu, id cuối, cấp thẻ).
insert into public.fco_tcdc_draft_pool (player_id, level)
  select generate_series(a, b), l from (values ${runs.map(r => `(${r.join(', ')})`).join(', ')}) v(a, b, l)
on conflict (player_id) do update set level = excluded.level;
update public.fco_tcdc_draft_pool set uncapped = true where player_id = 4106;  -- F. Rijkaard EL: ngoài trần tổng giá trị, như Tuyển chọn siêu sao`);
