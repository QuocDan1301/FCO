-- Thẻ riêng (sự kiện Tạo thẻ) cần ít nhất 1 vạch năng lượng (20%) mới đập được (người dùng 2026-12-24, luật công khai trên màn đập).
--   · Dưới 1 vạch: máy chủ báo FCO_MIN_BARS, không mất phôi, không mất BP, thẻ giữ nguyên cấp. Từ 1 vạch trở lên: tỷ lệ tính như cũ.
--   · Thẻ thường và các mùa độc quyền (MYTHIC, DB, PXR, BLUE LOCK) không đổi.
--   · Chèn đúng một lệnh ngay sau dòng "energy := …" của hàm đập đang chạy; thân hàm khác bản mong đợi thì báo lỗi và không đổi gì. Chạy lại được.
-- Thứ tự: đẩy bản game mới → chạy file này. Riêng luật này không cần Đồng bộ dữ liệu.
begin;

do $$
declare
  fn regprocedure := coalesce(to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)'),
                              to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)'));
  def text;
  pat text := '(\menergy\s*:=\s*floor\(least\(100, total\) \* 10 \+ 0\.5\) / 10;)';
begin
  if fn is null then raise exception 'Máy chủ chưa có hàm đập thẻ: chạy 202611100013_fco_inventory_server.sql trước.'; end if;
  if to_regclass('public.fco_custom_cards') is null then raise exception 'Máy chủ chưa có bảng thẻ riêng: chạy 202612100023_fco_custom_card_nani.sql trước.'; end if;
  def := pg_get_functiondef(fn);
  if position('202612240021' in def) > 0 then raise notice '% đã có mức tối thiểu 1 vạch, bỏ qua', fn; return; end if;
  if (select count(*) from regexp_matches(def, pat, 'g')) <> 1 or def !~ '\mt_player\M' then
    raise exception 'Hàm % khác bản mong đợi (không thấy đúng một dòng tính năng lượng) — chưa đổi gì.', fn;
  end if;
  execute regexp_replace(def, pat, E'\\1\n  /* 202612240021: thẻ riêng cần ít nhất 1 vạch */\n'
    || E'  if energy < 20 and exists (select 1 from public.fco_custom_cards c where c.player_id = t_player) then raise exception ''FCO_MIN_BARS'' using errcode = ''P0001''; end if;');
  raise notice 'Đã thêm mức tối thiểu 1 vạch cho thẻ riêng ở %', fn;
end $$;

notify pgrst, 'reload schema';
commit;

-- Kết quả (chỉ đọc): cột đầu phải là true; cột sau là số thẻ riêng áp dụng.
select position('202612240021' in pg_get_functiondef(coalesce(to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)'),
  to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)')))) > 0 as "thẻ riêng cần 1 vạch",
  (select count(*) from public.fco_custom_cards) as "số thẻ riêng";
