-- Thu phí Bảo vệ nâng cấp cho thẻ riêng sự kiện Tạo thẻ (người dùng 2026-12-24: "thu phí bảo vệ cho thẻ đặc biệt").
--   · Lỗi cũ: phí = giá thẻ × tỷ lệ bảo hiểm × mức %, mà thẻ riêng có giá 0 BP → bảo vệ 100% miễn phí, đập phôi rác mãi không mất cấp.
--   · Nay thẻ riêng trả phí theo GIÁ THAM CHIẾU = thẻ thường cùng mùa, cùng OVR (rules.protectPrices của bộ dữ liệu, src/protect-price.ts).
--     Giá thẻ riêng vẫn là 0 BP ở mọi chỗ khác (giá trị đội hình, chợ, hồ sơ). Thẻ thường không đổi. Cấp của các thẻ đang có giữ nguyên.
--   · Từ lúc chạy file này tới lúc admin Đồng bộ dữ liệu bản game mới: thẻ riêng tạm KHÔNG dùng được bảo vệ (báo "Thẻ này chưa có giá."),
--     đập không bảo vệ vẫn bình thường.
--   · Vá đúng một dòng "price := …" trong thân hàm đập đang chạy; thân hàm khác bản mong đợi thì báo lỗi và không đổi gì. Chạy lại được.
-- Thứ tự: chạy file này → đẩy bản game mới → Quản trị → Đồng bộ dữ liệu.
begin;

-- Giá dùng để tính phí bảo vệ. Thẻ riêng chưa có giá tham chiếu → null (hàm đập báo FCO_NO_PRICE), không rơi về giá 0.
create or replace function public.fco_protect_price(p_rules jsonb, p_player integer, p_level integer) returns bigint
language plpgsql stable security definer set search_path = '' as $$
begin
  if exists (select 1 from public.fco_custom_cards c where c.player_id = p_player) or coalesce(p_rules->'protectPrices' ? p_player::text, false) then
    return nullif((p_rules->'protectPrices'->(p_player::text)->>(p_level - 1))::bigint, 0);
  end if;
  return public.fco_inv_price(p_player, p_level);
end;
$$;
revoke all on function public.fco_protect_price(jsonb, integer, integer) from public, anon, authenticated;

do $$
declare
  fn regprocedure := coalesce(to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)'),
                              to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)'));
  def text;
  pat text := 'price\s*:=\s*public\.fco_inv_price\(\s*t_player\s*,\s*t_level\s*\)\s*;';
begin
  if fn is null then raise exception 'Máy chủ chưa có hàm đập thẻ: chạy 202611100013_fco_inventory_server.sql trước.'; end if;
  if to_regclass('public.fco_custom_cards') is null then raise exception 'Máy chủ chưa có bảng thẻ riêng: chạy 202612100023_fco_custom_card_nani.sql trước.'; end if;
  def := pg_get_functiondef(fn);
  if position('202612240010' in def) > 0 then raise notice '% đã thu phí bảo vệ thẻ riêng, bỏ qua', fn; return; end if;
  if (select count(*) from regexp_matches(def, pat, 'g')) <> 1 or def !~ '\mrules\M' or position('FCO_NO_PRICE' in def) = 0 then
    raise exception 'Hàm % khác bản mong đợi (không thấy đúng một dòng tính giá bảo vệ) — chưa đổi gì.', fn;
  end if;
  execute regexp_replace(def, pat, 'price := public.fco_protect_price(rules, t_player, t_level); /* 202612240010: thẻ riêng trả phí theo giá tham chiếu */');
  raise notice 'Đã thu phí bảo vệ thẻ riêng ở %', fn;
end $$;

notify pgrst, 'reload schema';
commit;

-- Kết quả (chỉ đọc): cột đầu phải là true; cột sau là số thẻ riêng đã có giá tham chiếu (0 = chưa Đồng bộ dữ liệu bản game mới).
select position('202612240010' in pg_get_functiondef(coalesce(to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)'),
  to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)')))) > 0 as "đã thu phí bảo vệ thẻ riêng",
  (select count(*) from public.fco_custom_cards c where public.fco_protect_price((select rules from public.fco_inventory where id = 1), c.player_id, 12) is not null) as "thẻ riêng có giá tham chiếu";
