begin;

-- Đội hình tối đa 50 người (người dùng 2026-12-06: "tăng số lượng cầu thủ bên đội hình lên 50 người"): 11 đá chính + 7 thay thế + 32 dự bị
-- (trước 28 = 10 dự bị; src/squad.ts SQUAD_LIMIT / SQUAD_RESERVE_MAX). Máy chủ: giới hạn kho 500 không tính cầu thủ trong bộ đội hình đang dùng,
-- trừ tối đa 50 thay vì 28 (như 202612050002_fco_inventory_cap_lineup.sql, chỉ đổi con số). Phần còn lại của đội hình (thêm / xếp cầu thủ) là của game.
-- Chạy sau 202612050002_fco_inventory_cap_lineup.sql. Chạy lại được.

create or replace function public.fco_inv_lineup_count(p_data jsonb) returns integer
language plpgsql stable set search_path = '' as $$
declare a integer := 0; s jsonb; m text[];
begin
  if jsonb_typeof(p_data->'cards') <> 'array' then return 0; end if;
  if jsonb_typeof(p_data->'lineups'->'active') = 'number' then a := floor((p_data->'lineups'->>'active')::numeric)::integer; end if;
  s := case when jsonb_typeof(p_data->'lineups'->'sets') = 'array' and a >= 0 then p_data->'lineups'->'sets'->a end;
  if jsonb_typeof(s) = 'object' then
    select coalesce(array_agg(distinct x.u), '{}') into m from (
      select jsonb_array_elements_text(case when jsonb_typeof(s->'slots') = 'array' then jsonb_path_query_array(s->'slots', '$[*] ? (@.type() == "string")') else '[]'::jsonb end) u
      union all select jsonb_array_elements_text(case when jsonb_typeof(s->'subs') = 'array' then jsonb_path_query_array(s->'subs', '$[*] ? (@.type() == "string")') else '[]'::jsonb end)
      union all select jsonb_array_elements_text(case when jsonb_typeof(s->'reserve') = 'array' then jsonb_path_query_array(s->'reserve', '$[*] ? (@.type() == "string")') else '[]'::jsonb end)
    ) x;
  elsif jsonb_typeof(p_data->'squad') = 'array' then
    select coalesce(array_agg(distinct u), '{}') into m from jsonb_array_elements_text(jsonb_path_query_array(p_data->'squad', '$[*] ? (@.type() == "string")')) u;
  else
    return 0;
  end if;
  return least(50, (select count(distinct c->>'uid')::integer from jsonb_array_elements(p_data->'cards') c
                    where jsonb_typeof(c) = 'object' and c->>'uid' = any(m)));
end;
$$;
revoke all on function public.fco_inv_lineup_count(jsonb) from public, anon, authenticated;

commit;
