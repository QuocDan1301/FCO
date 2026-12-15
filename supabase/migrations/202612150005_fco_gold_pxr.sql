begin;

-- Mùa PXR (PHOENIX RISING) có ô CSA vàng tự chọn +5, +7 và ô riêng +10 (người dùng 2026-12-15: "Thêm csa vàng tự chọn +5 +7 cho mùa PXR" rồi "+10 nữa")
-- → PXR có 4 ô: +5 / +7 / +10 / +11 (ô +11 chung mọi thẻ); ô +10 hiện chỉ PXR có. Chọn trong Thông tin cầu thủ, đổi miễn phí; thẻ tụt dưới mốc thì mất CSA ô đó.
-- fco_gold_card: viết lại bản 202612140003_fco_gold_ty26.sql, thêm 'PXR' vào danh sách mùa của ô "7" và ô "5", thêm ô "10" (chỉ 'PXR').
-- fco_inv_gold: vá danh sách ô nhận được ('5', '7', '11') → ('5', '7', '10', '11'); phần còn lại không đổi (gọi fco_gold_card để lọc).
-- Mùa thẻ lấy từ fco_cat_players.season ('PXR', có sau khi chạy 202612150004_fco_season_pxr.sql + Đồng bộ dữ liệu).
-- Chạy sau 202612140003_fco_gold_ty26.sql và 202612150004_fco_season_pxr.sql. Chạy lại được.

create or replace function public.fco_gold_card(p_card jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
declare lv integer := coalesce((p_card->>'level')::integer, 0); season text; pos text; g jsonb := '{}'::jsonb; v text; k text;
  gk_traits constant text[] := array['57', '60', '68'];
  all_traits constant text[] := array['50', '51', '52', '53', '54', '55', '56', '57', '59', '60', '62', '63', '64', '65', '66', '67', '68'];
begin
  if jsonb_typeof(p_card->'gold') <> 'object' then return p_card - 'gold'; end if;
  select cp.season, cp.pos into season, pos from public.fco_cat_players cp where cp.id = (p_card->>'playerId')::integer;
  -- Xét ô cấp cao trước: CSA trùng với ô cao hơn thì bỏ ô thấp.
  foreach k in array array['11', '10', '7', '5'] loop
    v := p_card->'gold'->>k;
    if v is null or not (v = any(all_traits)) or (pos = 'GK') <> (v = any(gk_traits)) then continue; end if;
    if k = '11' and lv < 11 then continue; end if;
    if k = '10' and (lv < 10 or coalesce(season, '') not in ('PXR')) then continue; end if;
    if k = '7' and (lv < 7 or coalesce(season, '') not in ('ICON TM', 'INFINITE PRIME', 'PRIME', 'EL', 'NARUTO', 'MY', 'DB', '26TY', 'PXR')) then continue; end if;
    if k = '5' and (lv < 5 or coalesce(season, '') not in ('EL', 'MY', 'DB', 'PXR')) then continue; end if;
    if exists (select 1 from jsonb_each_text(g) e where e.value = v) then continue; end if;
    g := g || jsonb_build_object(k, v);
  end loop;
  return case when g = '{}'::jsonb then p_card - 'gold' else jsonb_set(p_card, '{gold}', g) end;
end;
$$;

do $$
declare def text;
begin
  def := pg_get_functiondef('public.fco_inv_gold(text, text, text)'::regprocedure);
  if position('p_slot not in (''5'', ''7'', ''10'', ''11'')' in def) = 0 then
    if position('p_slot not in (''5'', ''7'', ''11'')' in def) = 0 then raise exception 'fco_inv_gold: không tìm thấy danh sách ô để vá'; end if;
    execute replace(def, 'p_slot not in (''5'', ''7'', ''11'')', 'p_slot not in (''5'', ''7'', ''10'', ''11'')');
  end if;
end;
$$;

commit;