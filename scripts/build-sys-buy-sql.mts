import { writeFileSync } from 'node:fs';
import { MAX_LEVEL, players } from '../src/game.ts';
import { systemBuyBase } from '../src/market.ts';

// Ghi migration bảng fco_mkt_sys_buy: giá hệ thống MUA của các mùa trong SEASON_OVR_BOOST = giá trước khi nâng OVR (src/market.ts systemBuyBase).
// Chạy: npx tsx scripts/build-sys-buy-sql.mts <file .sql>. Đổi SEASON_OVR_BOOST / bảng giá sau khi migration đã chạy thì xuất ra file migration MỚI.
const out = process.argv[2];
if (!out) throw new Error('Thiếu tên file .sql');
const byPrices = new Map<string, number[]>();
for (const p of players) {
  if (systemBuyBase({ playerId: p.id, level: 1 }) === null) continue;
  const key = Array.from({ length: MAX_LEVEL }, (_, i) => systemBuyBase({ playerId: p.id, level: i + 1 })).join();
  byPrices.set(key, [...byPrices.get(key) ?? [], p.id]);
}
const count = [...byPrices.values()].reduce((n, ids) => n + ids.length, 0);
const rows = [...byPrices].map(([prices, ids]) => `  ('{${ids.join()}}', '{${prices}}')`).join(',\n');
writeFileSync(out, `-- HỆ THỐNG MUA THẺ CỦA 34 MÙA VỪA NÂNG OVR THEO GIÁ TRƯỚC KHI NÂNG (người dùng 2026-12-23: "hoàn lại bằng giá cũ", người chơi tự chọn, trừ thuế như thường).
--   Bán thẻ: có người chơi đặt mua thì khớp theo giá mới như cũ (BP chỉ chuyển tay). Không có ai thì hệ thống mua ngay, nhưng tối đa bằng giá trước khi
--   nâng OVR (bảng fco_mkt_sys_buy). Thẻ mùa khác không đổi. Không thu thẻ của ai, không đổi số dư, thuế vẫn trừ lúc nhận BP (202612090005).
-- THỨ TỰ: tạm dừng game → 202612220002_fco_bp_div32.sql → file này → đưa web mới lên → Đồng bộ dữ liệu. Giá trong bảng theo thang đã chia 32,
--   nên file tự dừng nếu 202612220002 chưa chạy. Chạy lại được.
-- Bảng giá do scripts/build-sys-buy-sql.mts xuất từ src/market.ts (${count} thẻ, ${byPrices.size} bảng giá khác nhau).
begin;

do $$ begin
  if to_regclass('public.fco_bp_rescales') is null then
    raise exception 'Chưa chạy 202612220002_fco_bp_div32.sql (chia BP cho 32). Chạy file đó trước.';
  end if;
end $$;

create table if not exists public.fco_mkt_sys_buy (player_id integer primary key, prices bigint[] not null);
alter table public.fco_mkt_sys_buy enable row level security;
revoke all on public.fco_mkt_sys_buy from public, anon, authenticated;

delete from public.fco_mkt_sys_buy where player_id > 0;
insert into public.fco_mkt_sys_buy (player_id, prices)
select unnest(v.ids::integer[]), v.prices::bigint[] from (values
${rows}
) v(ids, prices);

-- Như 202612090005_fco_market_tax_at_claim.sql, thêm trần giá trước khi nâng OVR.
create or replace function public.fco_mkt_system_take(r public.fco_mkt_orders) returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  ref bigint := public.fco_inv_price(r.player_id, r.level);
  old bigint := (select b.prices[r.level] from public.fco_mkt_sys_buy b where b.player_id = r.player_id);
  at bigint := least(r.price, case when ref > 0 then ref end, case when old > 0 then old end);
  due boolean := r.tax is null;
  fee bigint := case when r.tax is null then 0 else floor(at * r.tax / 100)::bigint end;
begin
  update public.fco_mkt_orders set status = 'system', closed_at = now(), fill_price = at where id = r.id and status = 'open';
  if not found then return; end if;
  insert into public.fco_mkt_deliveries (user_id, bp, kind, order_id, title, detail, tax_due) values (r.user_id, at - fee, 'sell', r.id,
    'Nhận BP · ' || public.fco_mkt_label(r.player_id, r.level), 'Hệ thống mua ngay · Giá '
      || public.fco_inv_money(at) || ' BP' || case when at < r.price then case when at = old then ' (giá trước khi nâng OVR; treo ' else ' (giá tham chiếu; treo ' end || public.fco_inv_money(r.price) || ' BP)' else '' end
      || case when due then '' else ' · Phí ' || public.fco_inv_num(r.tax) || '%: ' || public.fco_inv_money(fee) || ' BP · +' || public.fco_inv_money(at - fee) || ' BP' end, due);
end;
$$;
revoke all on function public.fco_mkt_system_take(public.fco_mkt_orders) from public, anon, authenticated;

-- Dòng lịch sử lúc bán không còn ghi "đúng giá bán" (giá thật xem ở Lịch sử chuyển nhượng). Vá tại chỗ, giữ mọi bản vá cũ của fco_mkt_sell.
do $$ declare def text := pg_get_functiondef('public.fco_mkt_sell(text, jsonb, integer)'::regprocedure); begin
  if position(' thẻ đúng giá bán' in def) > 0 then execute replace(def, ' thẻ đúng giá bán', ' thẻ'); end if;
end $$;

commit;

-- Kiểm tra sau khi chạy: phải ra ${count} thẻ; Jordi Alba BOE21 (3502) +1 = 281, +8 = 184737.
-- select count(*), (select prices[1] from public.fco_mkt_sys_buy where player_id = 3502) l1, (select prices[8] from public.fco_mkt_sys_buy where player_id = 3502) l8 from public.fco_mkt_sys_buy;
`);
console.log(count, 'thẻ,', byPrices.size, 'bảng giá');
