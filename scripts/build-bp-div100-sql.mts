import { writeFileSync } from 'node:fs';
import { MAX_LEVEL, players } from '../src/game.ts';
import { systemBuyBase } from '../src/market.ts';

// Ghi migration "giảm 32 lần → 100 lần" (người dùng 2026-12-24). Bảng fco_mkt_sys_buy (giá hệ thống mua thẻ có từ trước khi nâng OVR) xuất từ src/market.ts.
// Chạy: npx tsx scripts/build-bp-div100-sql.mts <file .sql>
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
writeFileSync(out, `-- BP: ĐỔI MỨC GIẢM TỪ 32 LẦN LÊN 100 LẦN (người dùng 2026-12-24: "thay đổi giảm 32 lần lên giảm 100 lần", "giảm mọi thứ trừ bp trong sự kiện").
-- 202612220002_fco_bp_div32.sql đã chia 32, nên file này nhân tiếp 32/100 = 0,32 để ra đúng 1/100 so với ban đầu.
--
-- CHẠY MỘT LẦN: khoá ở bảng fco_bp_rescales (key 'div100'); chạy lại chỉ báo notice, không giảm lần nữa.
-- Thứ tự: bật Bảo trì → chạy file này → đẩy bản game mới → Quản trị "Đồng bộ dữ liệu" (giá cầu thủ mới) → tắt Bảo trì.
--   Không để người chơi vào giữa chừng: số dư đã giảm mà giá cầu thủ còn cũ thì bán thẻ lúc đó được lời hơn 3 lần.
--
-- GIẢM: số dư BP mọi tài khoản · giá mọi lệnh chợ (lệnh mua đang giữ BP hoàn lại đúng số mới) · BP chờ nhận từ chợ · quà Admin chưa nhận ·
--   BXH Giá trị đội hình · Star Point · gift code · quà nạp · vòng quay GLXH · tỉ giá nạp BP (1.000đ = 312,5M → 100M) + điểm đua nạp theo BP ·
--   giá hệ thống mua thẻ có từ trước khi nâng OVR · trần tổng giá trị Tuyển chọn của Thăng cấp đỉnh cao (300M → 96M) và Tuyển chọn siêu sao
--   (218,75M → 70M): đây là trần theo GIÁ cầu thủ, giá hạ thì trần hạ theo để danh sách chọn được giữ nguyên.
-- KHÔNG ĐỔI: quà BP của mọi sự kiện (Thăng cấp đỉnh cao, G.O.A.T, Tuyển chọn siêu sao, Bi Lắc, VQTG, Cờ tỷ phú, Đường chuyền siêu sao) kể cả phần đang chờ;
--   FC, Star Point (điểm), lịch sử, sổ cái.
-- SINH bởi scripts/build-bp-div100-sql.mts (${count} thẻ, ${byPrices.size} bảng giá). Chạy SAU 202612240014_fco_mkt_stale_buys.sql.
-- Test: tests/bp-div100.test.ts, supabase/tests/fco-bp-div100.pglite.mjs.
begin;

do $$ begin
  if to_regclass('public.fco_bp_rescales') is null or not exists (select 1 from public.fco_bp_rescales where key = 'div32') then
    raise exception 'Chưa chạy 202612220002_fco_bp_div32.sql (chia BP cho 32). Chạy file đó trước.';
  end if;
end $$;

-- Nhân mọi khoá "bp" (số) trong một jsonb, ở mọi độ sâu.
create or replace function public.fco_bp_mul(j jsonb, f numeric) returns jsonb language plpgsql immutable set search_path = '' as $$
begin
  if j is null then return null; end if;
  case jsonb_typeof(j)
    when 'object' then
      return (select coalesce(jsonb_object_agg(k, case when k = 'bp' and jsonb_typeof(v) = 'number'
        then to_jsonb(case when v::text::numeric > 0 then greatest(1, round(v::text::numeric * f)) else round(v::text::numeric * f) end::bigint)
        else public.fco_bp_mul(v, f) end), '{}'::jsonb) from jsonb_each(j) as e(k, v));
    when 'array' then
      return (select coalesce(jsonb_agg(public.fco_bp_mul(v, f) order by i), '[]'::jsonb) from jsonb_array_elements(j) with ordinality as a(v, i));
    else return j;
  end case;
end;
$$;
revoke all on function public.fco_bp_mul(jsonb, numeric) from public, anon, authenticated;
create table if not exists public.fco_mkt_sys_buy (player_id integer primary key, prices bigint[] not null);
alter table public.fco_mkt_sys_buy enable row level security;
revoke all on public.fco_mkt_sys_buy from public, anon, authenticated;

do $$
declare
  k constant numeric := 0.32;
  t record; def text; nd text; rest text; m text[]; pos integer; n bigint;
begin
  if exists (select 1 from public.fco_bp_rescales where key = 'div100') then
    raise notice 'BP đã giảm lên 100 lần lúc %, bỏ qua.', (select at from public.fco_bp_rescales where key = 'div100');
    return;
  end if;
  insert into public.fco_bp_rescales (key, divisor) values ('div100', 100);

  -- 1. Số dư.
  update public.fco_game_saves
     set data = jsonb_set(data, '{balance}', to_jsonb(round((data->>'balance')::numeric * k)::bigint)), revision = revision + 1, updated_at = now()
   where jsonb_typeof(data->'balance') = 'number' and (data->>'balance')::numeric <> 0;
  get diagnostics n = row_count; raise notice 'Số dư BP: % bản lưu', n;

  -- 2. Chợ, quà chờ nhận, BXH.
  update public.fco_mkt_orders set price = greatest(1, round(price * k))::bigint,
         fill_price = case when fill_price is null then null else greatest(1, round(fill_price * k))::bigint end
   where true;
  get diagnostics n = row_count; raise notice 'Lệnh chợ: %', n;
  update public.fco_mkt_deliveries set bp = round(bp * k)::bigint where claimed_at is null and bp <> 0;
  update public.fco_admin_gifts set rewards = public.fco_bp_mul(rewards, k) where claimed_at is null and rewards::text like '%"bp"%';
  update public.fco_ranks set squad_value = round(squad_value * k)::bigint where squad_value > 0;

  -- 3. Quà ngoài sự kiện nằm trong bảng (chưa có bảng / cột thì bỏ qua).
  for t in select * from (values ('fco_stp_packages', 'items'), ('fco_gift_codes', 'rewards'), ('fco_topup_gift_tiers', 'rewards'), ('fco_topup_milestones', 'rewards')) v(tbl, col) loop
    if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = t.tbl and column_name = t.col) then
      execute format('update public.%I set %I = public.fco_bp_mul(%I, $1) where %I::text like %L', t.tbl, t.col, t.col, t.col, '%"bp"%') using k;
      get diagnostics n = row_count; raise notice '%.%: % dòng', t.tbl, t.col, n;
    end if;
  end loop;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'fco_topup_race' and column_name = 'bp_per_fc') then
    execute 'alter table public.fco_topup_race alter column bp_per_fc set default 100000';
    execute 'update public.fco_topup_race set bp_per_fc = bp_per_fc * $1 where true' using k;
  end if;

  -- 4. Số viết thẳng trong hàm (vá bản đang chạy).
  if to_regprocedure('public.fco_glxh_wheel_rules()') is not null then
    rest := pg_get_functiondef('public.fco_glxh_wheel_rules()'::regprocedure); nd := '';
    loop
      m := regexp_match(rest, '("bp"\\s*:\\s*)(\\d+)');
      exit when m is null;
      pos := position(m[1] || m[2] in rest);
      nd := nd || substr(rest, 1, pos - 1) || m[1] || greatest(1, round(m[2]::numeric * k))::bigint::text;
      rest := substr(rest, pos + length(m[1] || m[2]));
    end loop;
    if nd = '' then raise exception 'Không thấy "bp" trong fco_glxh_wheel_rules()'; end if;
    execute nd || rest;
  end if;
  for t in select * from (values ('fco_tcdc_rules'), ('fco_tcss_rules')) v(fn) loop
    if to_regprocedure('public.' || t.fn || '()') is null then raise notice '%() chưa có trên máy chủ, bỏ qua', t.fn; continue; end if;
    def := pg_get_functiondef(('public.' || t.fn || '()')::regprocedure);
    m := regexp_match(def, '"cap"\\s*:\\s*(\\d+)');
    if m is null then raise exception 'Không thấy draft cap trong %()', t.fn; end if;
    execute regexp_replace(def, '"cap"\\s*:\\s*\\d+', '"cap": ' || round(m[1]::numeric * k)::bigint);
  end loop;
  if to_regprocedure('public.fco_bp_per_vnd()') is not null then
    def := pg_get_functiondef('public.fco_bp_per_vnd()'::regprocedure);
    m := regexp_match(def, 'select\\s+(\\d+)::bigint');
    if m is null then raise exception 'Không thấy số BP trong fco_bp_per_vnd()'; end if;
    execute regexp_replace(def, 'select\\s+\\d+::bigint', 'select ' || round(m[1]::numeric * k)::bigint || '::bigint');
  end if;
end;
$$;

-- 5. Giá hệ thống mua thẻ có từ trước khi nâng OVR (thay bảng của 202612230001, cùng công thức với game).
delete from public.fco_mkt_sys_buy where player_id > 0;
insert into public.fco_mkt_sys_buy (player_id, prices)
select unnest(v.ids::integer[]), v.prices::bigint[] from (values
${rows}
) v(ids, prices);

notify pgrst, 'reload schema';
commit;

-- Kiểm tra: ti_gia = 100000, vong_quay_o_dau = 1000000000, tran_tuyen_chon = 96000000 (NULL nếu chưa chạy 202612240012), the_cu = ${count}.
select (select at from public.fco_bp_rescales where key = 'div100') as da_giam_luc,
  public.fco_bp_per_vnd() as ti_gia,
  public.fco_glxh_wheel_rules()->'prizes'->0->>'bp' as vong_quay_o_dau,
  (select substring(p.prosrc from '"cap"\\s*:\\s*(\\d+)') from pg_proc p where p.oid = to_regprocedure('public.fco_tcdc_rules()')) as tran_tuyen_chon,
  (select count(*) from public.fco_mkt_sys_buy) as the_cu;
`);
console.log(count, 'thẻ,', byPrices.size, 'bảng giá');
