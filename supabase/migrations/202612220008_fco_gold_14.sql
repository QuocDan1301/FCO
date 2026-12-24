begin;

-- Thẻ +14 trở lên có thêm 1 ô CSA vàng tự chọn, mọi mùa (người dùng 2026-12-22: "Cầu thủ đạt +14 trở lên cũng sẽ được thêm 1 chỉ số ẩn vàng").
-- Ô "14" như ô "11": đổi miễn phí, GK chỉ chọn CSA của GK, không trùng CSA gốc / ô khác; thẻ tụt dưới +14 thì mất CSA ô này.
-- fco_gold_card: viết lại bản 202612150005_fco_gold_pxr.sql, thêm ô "14"; các ô cũ giữ nguyên.
-- fco_inv_gold: vá danh sách ô nhận được, thêm '14'. GLXH (fco_ranked_play) gửi mọi ô đang có trong thẻ nên không phải sửa.
-- Chạy sau 202612150005_fco_gold_pxr.sql. Chạy lại được. Không cần Đồng bộ dữ liệu.

create or replace function public.fco_gold_card(p_card jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
declare lv integer := coalesce((p_card->>'level')::integer, 0); season text; pos text; g jsonb := '{}'::jsonb; v text; k text;
  gk_traits constant text[] := array['57', '60', '68'];
  all_traits constant text[] := array['50', '51', '52', '53', '54', '55', '56', '57', '59', '60', '62', '63', '64', '65', '66', '67', '68'];
begin
  if jsonb_typeof(p_card->'gold') <> 'object' then return p_card - 'gold'; end if;
  select cp.season, cp.pos into season, pos from public.fco_cat_players cp where cp.id = (p_card->>'playerId')::integer;
  -- Xét ô cấp cao trước: CSA trùng với ô cao hơn thì bỏ ô thấp.
  foreach k in array array['14', '11', '10', '7', '5'] loop
    v := p_card->'gold'->>k;
    if v is null or not (v = any(all_traits)) or (pos = 'GK') <> (v = any(gk_traits)) then continue; end if;
    if k = '14' and lv < 14 then continue; end if;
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
  if position('p_slot not in (''5'', ''7'', ''10'', ''11'', ''14'')' in def) = 0 then
    if position('p_slot not in (''5'', ''7'', ''10'', ''11'')' in def) = 0 then raise exception 'fco_inv_gold: không tìm thấy danh sách ô để vá'; end if;
    execute replace(def, 'p_slot not in (''5'', ''7'', ''10'', ''11'')', 'p_slot not in (''5'', ''7'', ''10'', ''11'', ''14'')');
  end if;
end;
$$;

commit;
