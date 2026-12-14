begin;

-- Mùa 26TY (26 TEAM OF THE YEAR) có ô CSA vàng tự chọn +7 (người dùng 2026-12-14: "Cho các cầu thủ mùa 26TY mức thẻ +7 được lắp thêm chỉ số ẩn vàng tự chọn")
-- → 26TY có 2 ô: +7 / +11 (ô +11 chung mọi thẻ); KHÔNG có ô +5. Chọn trong Thông tin cầu thủ, đổi miễn phí; thẻ tụt dưới +7 thì mất CSA ô đó.
-- fco_gold_card: viết lại bản 202612120004_fco_gold_db.sql, chỉ thêm '26TY' vào danh sách mùa của ô "7".
-- fco_inv_gold không đổi (đã nhận ô '5', '7', '11'; gọi fco_gold_card để lọc). Mùa thẻ lấy từ fco_cat_players.season ('26TY', đã có sau khi Đồng bộ dữ liệu).
-- Chạy sau 202612120004_fco_gold_db.sql. Chạy lại được.

create or replace function public.fco_gold_card(p_card jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
declare lv integer := coalesce((p_card->>'level')::integer, 0); season text; pos text; g jsonb := '{}'::jsonb; v text; k text;
  gk_traits constant text[] := array['57', '60', '68'];
  all_traits constant text[] := array['50', '51', '52', '53', '54', '55', '56', '57', '59', '60', '62', '63', '64', '65', '66', '67', '68'];
begin
  if jsonb_typeof(p_card->'gold') <> 'object' then return p_card - 'gold'; end if;
  select cp.season, cp.pos into season, pos from public.fco_cat_players cp where cp.id = (p_card->>'playerId')::integer;
  -- Xét ô cấp cao trước: CSA trùng với ô cao hơn thì bỏ ô thấp.
  foreach k in array array['11', '7', '5'] loop
    v := p_card->'gold'->>k;
    if v is null or not (v = any(all_traits)) or (pos = 'GK') <> (v = any(gk_traits)) then continue; end if;
    if k = '11' and lv < 11 then continue; end if;
    if k = '7' and (lv < 7 or coalesce(season, '') not in ('ICON TM', 'INFINITE PRIME', 'PRIME', 'EL', 'NARUTO', 'MY', 'DB', '26TY')) then continue; end if;
    if k = '5' and (lv < 5 or coalesce(season, '') not in ('EL', 'MY', 'DB')) then continue; end if;
    if exists (select 1 from jsonb_each_text(g) e where e.value = v) then continue; end if;
    g := g || jsonb_build_object(k, v);
  end loop;
  return case when g = '{}'::jsonb then p_card - 'gold' else jsonb_set(p_card, '{gold}', g) end;
end;
$$;

commit;
