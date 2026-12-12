begin;

-- Mùa DB (DRAGON BALL) có ô CSA vàng tự chọn +5 và +7 như EL / MY (người dùng 2026-12-12: "Thêm csa vàng tự chọn cho mức thẻ +5 và +7 cho mùa DB")
-- → DB có 3 ô: +5 / +7 / +11 (ô +11 chung mọi thẻ). Chọn trong Thông tin cầu thủ, đổi miễn phí; thẻ tụt dưới mốc thì mất CSA của ô đó.
-- fco_gold_card: viết lại bản 202612060003_fco_gold_my.sql, chỉ thêm 'DB' vào danh sách mùa của ô "7" và ô "5".
-- fco_inv_gold đã nhận ô '5' từ 202611250007_fco_gold_el_5.sql nên không đổi. Mùa thẻ lấy từ fco_cat_players.season ('DB', đã có sau khi Đồng bộ dữ liệu).
-- Chạy sau 202612060003_fco_gold_my.sql. Chạy lại được.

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
    if k = '7' and (lv < 7 or coalesce(season, '') not in ('ICON TM', 'INFINITE PRIME', 'PRIME', 'EL', 'NARUTO', 'MY', 'DB')) then continue; end if;
    if k = '5' and (lv < 5 or coalesce(season, '') not in ('EL', 'MY', 'DB')) then continue; end if;
    if exists (select 1 from jsonb_each_text(g) e where e.value = v) then continue; end if;
    g := g || jsonb_build_object(k, v);
  end loop;
  return case when g = '{}'::jsonb then p_card - 'gold' else jsonb_set(p_card, '{gold}', g) end;
end;
$$;

commit;
