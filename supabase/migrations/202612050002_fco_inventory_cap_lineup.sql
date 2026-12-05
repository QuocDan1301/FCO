begin;

-- Giới hạn 500 thẻ KHÔNG tính cầu thủ trong bộ đội hình đang dùng (người dùng 2026-12-05: người chơi bán hết cầu thủ trong kho rồi mà mở
-- 500 gói vẫn báo đầy → chọn cách B). Trước đây trigger đếm cả cầu thủ đang ra sân / Thay thế / Dự bị, trong khi TTCN hiện kho
-- = số thẻ trừ đội hình đang dùng → kho "0 / 500" mà mở 500 gói bị FCO_INVENTORY_FULL.
-- Đội hình đang dùng = data.lineups.sets[active]: slots + subs + reserve (như membersOf / tab "Đội hình chính" ở TTCN); bộ chưa có
-- (dữ liệu cũ) thì lấy danh sách đăng ký data.squad. Chỉ trừ thẻ có thật trong kho, tối đa 28 (SQUAD_LIMIT = 11 + 7 thay thế + 10 dự bị)
-- để bản lưu sửa tay không lách được giới hạn. Vẫn như 202611250012_fco_inventory_cap_500.sql: chỉ chặn khi tổng số thẻ TĂNG và kho
-- (ngoài đội hình) vượt 500; bán / xoá / đập luôn được; danh sách miễn + acc phụ vẫn miễn.
-- Game: src/squad.ts inventoryCount. Chạy sau 202612050001_fco_el_serial_skip_sub.sql. Chạy lại được.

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
  return least(28, (select count(distinct c->>'uid')::integer from jsonb_array_elements(p_data->'cards') c
                    where jsonb_typeof(c) = 'object' and c->>'uid' = any(m)));
end;
$$;
revoke all on function public.fco_inv_lineup_count(jsonb) from public, anon, authenticated;

create or replace function public.fco_inv_cap_guard() returns trigger language plpgsql security definer set search_path = '' as $$
declare n_new integer; n_old integer;
begin
  n_new := case when jsonb_typeof(new.data->'cards') = 'array' then jsonb_array_length(new.data->'cards') else 0 end;
  if n_new <= 500 then return new; end if;
  n_old := case when jsonb_typeof(old.data->'cards') = 'array' then jsonb_array_length(old.data->'cards') else 0 end;
  if n_new <= n_old then return new; end if;
  if n_new - public.fco_inv_lineup_count(new.data) <= 500 then return new; end if;
  if exists (select 1 from public.fco_inv_cap_exempt x where x.user_id = new.user_id) or public.fco_is_sub(new.user_id) then return new; end if;
  raise exception 'FCO_INVENTORY_FULL' using errcode = 'P0001';
end;
$$;
revoke all on function public.fco_inv_cap_guard() from public, anon, authenticated;

commit;
