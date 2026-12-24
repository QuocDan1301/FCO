-- CHIA BP CHO 32, BẢN NHANH. Chạy THAY CHO 202612220002_fco_bp_div32.sql, đúng ở vị trí của file đó (TRƯỚC 202612230001_fco_mkt_sys_buy_old_price.sql).
-- Vì sao có bản này: bảng lệnh chợ trên máy chủ có ~2,8 triệu dòng (1,9 GB), bản cũ viết lại toàn bộ nên chạy nhiều phút rồi bị ngắt.
-- Khác bản cũ: (1) chỉ sửa lệnh đang mở và lệnh còn chờ nhận, lịch sử đã đóng giữ giá lúc giao dịch; (2) tạm tắt trigger dọn thẻ lúc sửa số dư;
--   (3) đợi khoá tối đa 15 giây rồi báo lỗi thay vì treo. Số dư, BP chờ nhận, quà, tỉ giá và các hàm: y như bản cũ.
-- CHẠY MỘT LẦN: chung khoá 'div32' với bản cũ, nên bản cũ đã chạy xong thì file này tự bỏ qua và ngược lại.
-- Thứ tự: bật Bảo trì → chạy file này → các file còn thiếu → bản nhanh của ÷100 → đẩy bản game mới → Đồng bộ dữ liệu → tắt Bảo trì.
-- Test: supabase/tests/fco-bp-fast.pglite.mjs.
begin;
set local lock_timeout = '15s';          -- có phiên khác giữ khoá thì dừng sớm, không treo
set local statement_timeout = '10min';

create table if not exists public.fco_bp_rescales (
  key text primary key,
  divisor integer not null check (divisor > 1),
  at timestamptz not null default now()
);
alter table public.fco_bp_rescales enable row level security;
revoke all on public.fco_bp_rescales from public, anon, authenticated;

-- Chia mọi khoá "bp" (số) trong một jsonb, ở mọi độ sâu.
create or replace function public.fco_bp_div(j jsonb, d integer) returns jsonb language plpgsql immutable set search_path = '' as $$
begin
  if j is null then return null; end if;
  case jsonb_typeof(j)
    when 'object' then
      return (select coalesce(jsonb_object_agg(k, case when k = 'bp' and jsonb_typeof(v) = 'number'
        then to_jsonb(case when v::text::numeric > 0 then greatest(1, round(v::text::numeric / d)) else round(v::text::numeric / d) end::bigint)
        else public.fco_bp_div(v, d) end), '{}'::jsonb) from jsonb_each(j) as e(k, v));
    when 'array' then
      return (select coalesce(jsonb_agg(public.fco_bp_div(v, d) order by i), '[]'::jsonb) from jsonb_array_elements(j) with ordinality as a(v, i));
    else return j;
  end case;
end;
$$;
-- Chia mọi số sau "bp": trong mã nguồn một hàm (JSON viết thẳng trong hàm).
create or replace function public.fco_bp_div_text(src text, d integer) returns text language plpgsql immutable set search_path = '' as $$
declare outp text := ''; rest text := src; m text[]; pos integer;
begin
  loop
    m := regexp_match(rest, '("bp"\s*:\s*)(\d+)');
    exit when m is null;
    pos := position(m[1] || m[2] in rest);
    outp := outp || substr(rest, 1, pos - 1) || m[1] || greatest(1, round(m[2]::numeric / d))::bigint::text;
    rest := substr(rest, pos + length(m[1] || m[2]));
  end loop;
  return outp || rest;
end;
$$;
revoke all on function public.fco_bp_div(jsonb, integer), public.fco_bp_div_text(text, integer) from public, anon, authenticated;

do $$
declare
  d constant integer := 32;
  t record; f text; def text; nd text; m text[]; n bigint;
begin
  if exists (select 1 from public.fco_bp_rescales where key = 'div32') then
    raise notice 'BP đã chia 32 lúc %, bỏ qua.', (select at from public.fco_bp_rescales where key = 'div32');
    return;
  end if;
  insert into public.fco_bp_rescales (key, divisor) values ('div32', d);

  -- Dữ liệu thẻ không đổi nên bỏ qua 3 trigger dọn / đếm thẻ (nhanh gấp ~3 lần); bật lại ngay bên dưới, lỗi giữa chừng thì tự hoàn tác.
  alter table public.fco_game_saves disable trigger user;
  -- 1. Số dư BP.
  update public.fco_game_saves
     set data = jsonb_set(data, '{balance}', to_jsonb(round((data->>'balance')::numeric / d)::bigint)),
         revision = revision + 1, updated_at = now()
   where jsonb_typeof(data->'balance') = 'number' and (data->>'balance')::numeric <> 0;
  get diagnostics n = row_count; raise notice 'Số dư BP: % bản lưu', n;
  alter table public.fco_game_saves enable trigger user;

  -- 2. Chợ.
  -- CHỈ lệnh đang mở + lệnh còn BP / thẻ chờ nhận: game chỉ tính theo giá của hai loại này. Lịch sử đã đóng (hàng triệu dòng) giữ giá lúc giao dịch.
  update public.fco_mkt_orders set price = greatest(1, round(price::numeric / d))::bigint,
         fill_price = case when fill_price is null then null else greatest(1, round(fill_price::numeric / d))::bigint end
   where status = 'open';
  get diagnostics n = row_count; raise notice 'Lệnh chợ đang mở: %', n;
  update public.fco_mkt_orders set price = greatest(1, round(price::numeric / d))::bigint,
         fill_price = case when fill_price is null then null else greatest(1, round(fill_price::numeric / d))::bigint end
   where id = any(array(select order_id from public.fco_mkt_deliveries where claimed_at is null and order_id is not null)) and status <> 'open';
  get diagnostics n = row_count; raise notice 'Lệnh còn chờ nhận: %', n;
  update public.fco_mkt_deliveries set bp = round(bp::numeric / d)::bigint where claimed_at is null and bp <> 0;
  update public.fco_admin_gifts set rewards = public.fco_bp_div(rewards, d) where claimed_at is null and rewards::text like '%"bp"%';
  update public.fco_ranks set squad_value = round(squad_value::numeric / d)::bigint where squad_value > 0;

  -- 3. Quà trong bảng (bảng chưa có trên máy chủ thì bỏ qua).
  for t in select * from (values
      ('fco_bilac_rows', 'rewards'), ('fco_bilac_milestones', 'rewards'), ('fco_bilac_milestones', 'options'), ('fco_bilac_shop', 'rewards'),
      ('fco_bilac_race_rewards', 'rewards'), ('fco_vqtg_tiles', 'rewards'), ('fco_vqtg_milestones', 'options'),
      ('fco_ctp_rails', 'rewards'), ('fco_ctp_milestones', 'options'), ('fco_ctp_pending', 'outcomes'),
      ('fco_dcss_discs', 'rewards'), ('fco_dcss_rank_rewards', 'rewards'), ('fco_dcss_players', 'pending'),
      ('fco_tcss_race_rewards', 'rewards'), ('fco_stp_packages', 'items'), ('fco_gift_codes', 'rewards'),
      ('fco_topup_gift_tiers', 'rewards'), ('fco_topup_milestones', 'rewards')) v(tbl, col)
  loop
    if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = t.tbl and column_name = t.col) then
      execute format('update public.%I set %I = public.fco_bp_div(%I, %s) where %I::text like %L', t.tbl, t.col, t.col, d, t.col, '%"bp"%');
      get diagnostics n = row_count; raise notice '%.%: % dòng', t.tbl, t.col, n;
    end if;
  end loop;
  if to_regclass('public.fco_vqtg_state') is not null then update public.fco_vqtg_state set bp_pool = round(bp_pool::numeric / d)::bigint where bp_pool > 0; end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'fco_topup_race' and column_name = 'bp_per_fc') then
    execute format('alter table public.fco_topup_race alter column bp_per_fc set default %s', 10000000 / d);
    update public.fco_topup_race set bp_per_fc = bp_per_fc / d where true;
  end if;

  -- 4. Quà viết thẳng trong hàm.
  foreach f in array array['fco_goat_rules', 'fco_glxh_wheel_rules', 'fco_tcss_data', 'fco_dcss_ms_quick_rules', 'fco_dcss_ms_rules'] loop
    if to_regprocedure('public.' || f || '()') is null then continue; end if;
    def := pg_get_functiondef(('public.' || f || '()')::regprocedure);
    nd := public.fco_bp_div_text(def, d);
    if nd = def then raise exception 'Không thấy "bp" trong public.%()', f; end if;
    execute nd;
    raise notice 'Đã chia BP trong %()', f;
  end loop;
  if to_regprocedure('public.fco_vqtg_rules()') is not null then
    def := pg_get_functiondef('public.fco_vqtg_rules()'::regprocedure);
    m := regexp_match(def, '''bpPerJackpotFc'',\s*(\d+)');
    if m is null then raise exception 'Không thấy bpPerJackpotFc trong fco_vqtg_rules()'; end if;
    execute regexp_replace(def, '''bpPerJackpotFc'',\s*\d+', '''bpPerJackpotFc'', ' || round(m[1]::numeric / d)::bigint);
  end if;
  if to_regprocedure('public.fco_tcss_rules()') is not null then
    def := pg_get_functiondef('public.fco_tcss_rules()'::regprocedure);
    m := regexp_match(def, '"cap"\s*:\s*(\d+)');
    if m is null then raise exception 'Không thấy draft cap trong fco_tcss_rules()'; end if;
    execute regexp_replace(def, '"cap"\s*:\s*\d+', '"cap": ' || round(m[1]::numeric / d)::bigint);
  end if;
  if to_regprocedure('public.fco_bp_per_vnd()') is not null then
    def := pg_get_functiondef('public.fco_bp_per_vnd()'::regprocedure);
    m := regexp_match(def, 'select\s+(\d+)::bigint');
    if m is null then raise exception 'Không thấy số BP trong fco_bp_per_vnd()'; end if;
    execute regexp_replace(def, 'select\s+\d+::bigint', 'select ' || round(m[1]::numeric / d)::bigint || '::bigint');
  end if;
end;
$$;

notify pgrst, 'reload schema';
commit;
