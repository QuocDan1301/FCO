begin;

-- Đồng bộ dữ liệu kho thẻ chạy trùng nhau (2026-11-25: "duplicate key value violates unique constraint fco_cat_players_next_pkey" ở bước
-- cầu thủ 2801–3200): game của admin tự đồng bộ khi mở bản mới (App.tsx) + GitHub Actions sau deploy + admin bấm tay → hai lượt cùng
-- ghi một cầu thủ / gói vào bảng tạm. Nay ghi đè khi trùng mã (on conflict do update) nên lượt trùng hoặc gửi lại không làm hỏng đồng bộ.
-- Giữ nguyên mọi cột của bản đang chạy (202611170004_fco_market_group3_supply.sql, 202611140006 / 202611140014). Chạy lại được.

create or replace function public.fco_admin_catalog_players(p_version text, p_rows jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare n integer;
begin
  perform public.fco_require_catalog_writer();
  if p_version is distinct from (select staging from public.fco_inventory where id = 1) then raise exception 'FCO_CATALOG_INVALID' using errcode = '22023'; end if;
  insert into public.fco_cat_players_next(id, name, ovrs, prices, fixed, insurance, wage, pos, positions, clubs, nation, season, grp)
  select distinct on ((r->>0)::integer) (r->>0)::integer, r->>1,
    array(select v::integer from jsonb_array_elements_text(r->2) with ordinality x(v, o) order by o),
    array(select case when v = 'null' then null else v::bigint end from jsonb_array_elements_text(r->3) with ordinality x(v, o) order by o),
    (r->>4)::boolean, (r->>5)::double precision, greatest(0, coalesce((r->>6)::integer, 0)), left(coalesce(nullif(r->>7, ''), 'CM'), 4),
    array(select v from jsonb_array_elements_text(coalesce(r->8, '[]')) with ordinality x(v, o) order by o),
    array(select v from jsonb_array_elements_text(coalesce(r->9, '[]')) with ordinality x(v, o) order by o),
    coalesce(r->>10, ''), coalesce(r->>11, ''), coalesce((r->>12)::integer, 0)
  from jsonb_array_elements(p_rows) r
  on conflict (id) do update set name = excluded.name, ovrs = excluded.ovrs, prices = excluded.prices, fixed = excluded.fixed, insurance = excluded.insurance,
    wage = excluded.wage, pos = excluded.pos, positions = excluded.positions, clubs = excluded.clubs, nation = excluded.nation, season = excluded.season, grp = excluded.grp;
  get diagnostics n = row_count;
  return n;
end;
$function$;

create or replace function public.fco_admin_catalog_packs(p_version text, p_rows jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare n integer;
begin
  perform public.fco_require_catalog_writer();
  if p_version is distinct from (select staging from public.fco_inventory where id = 1) then raise exception 'FCO_CATALOG_INVALID' using errcode = '22023'; end if;
  insert into public.fco_cat_packs_next(id, name, label, price, shop, choose, available, players, weights, levels, level_weights, draft, draft_size, draft_level, fixed_levels)
  select distinct on (r->>'id') r->>'id', r->>'name', r->>'label', (r->>'price')::bigint, (r->>'shop')::boolean, (r->>'choose')::boolean, (r->>'available')::boolean,
    array(select v::integer from jsonb_array_elements_text(r->'players') with ordinality x(v, o) order by o),
    array(select v::double precision from jsonb_array_elements_text(r->'weights') with ordinality x(v, o) order by o),
    array(select v::integer from jsonb_array_elements_text(r->'levels') with ordinality x(v, o) order by o),
    array(select v::double precision from jsonb_array_elements_text(r->'levelWeights') with ordinality x(v, o) order by o),
    array(select v::integer from jsonb_array_elements_text(r->'draft') with ordinality x(v, o) order by o),
    (r->>'draftSize')::integer, (r->>'draftLevel')::integer,
    array(select v::integer from jsonb_array_elements_text(coalesce(r->'fixedLevels', '[]')) with ordinality x(v, o) order by o)
  from jsonb_array_elements(p_rows) r
  on conflict (id) do update set name = excluded.name, label = excluded.label, price = excluded.price, shop = excluded.shop, choose = excluded.choose,
    available = excluded.available, players = excluded.players, weights = excluded.weights, levels = excluded.levels, level_weights = excluded.level_weights,
    draft = excluded.draft, draft_size = excluded.draft_size, draft_level = excluded.draft_level, fixed_levels = excluded.fixed_levels;
  get diagnostics n = row_count;
  return n;
end;
$function$;

commit;
