-- Thẻ đặc biệt (thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn") chỉ được Bảo vệ nâng cấp khi thanh năng lượng từ 2 vạch (40%) trở lên
-- (người dùng 2026-12-27: "đập thẻ đặc biệt mà thanh năng lượng dưới 2 vạch thì không được bảo vệ").
--   · Dưới 2 vạch mà vẫn gửi lên mức bảo vệ: máy chủ báo FCO_PROTECT_BARS, không mất phôi, không mất BP, thẻ giữ nguyên cấp.
--     Bản game mới tự bỏ bảo vệ ở lượt đó và báo rõ trên màn đập + màn xác nhận, nên chỉ bản game cũ mới gặp lỗi này.
--   · Từ 1 tới dưới 2 vạch vẫn đập được nhưng không có bảo vệ; dưới 1 vạch vẫn không đập được (202612240021). Khôi phục cấp thẻ không đổi.
--   · Thẻ thường và các mùa độc quyền không đổi.
--   · Chèn đúng một lệnh ngay sau dòng "energy := …" của hàm đập đang chạy; thân hàm khác bản mong đợi thì báo lỗi và không đổi gì. Chạy lại được.
-- Không cần Đồng bộ dữ liệu. Chạy trước hay sau 202612270008 đều được.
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
  if position('202612270009' in def) > 0 then raise notice '% đã có luật 2 vạch, bỏ qua', fn; return; end if;
  if (select count(*) from regexp_matches(def, pat, 'g')) <> 1 or def !~ '\mt_player\M' or def !~ '\mpct\s+integer\s*:=\s*coalesce\(p_protect, 0\)' then
    raise exception 'Hàm % khác bản mong đợi (không thấy đúng một dòng tính năng lượng) — chưa đổi gì.', fn;
  end if;
  execute regexp_replace(def, pat, E'\\1\n  /* 202612270009: thẻ riêng cần ít nhất 2 vạch mới được bảo vệ */\n'
    || E'  if pct > 0 and energy < 40 and exists (select 1 from public.fco_custom_cards c where c.player_id = t_player) then raise exception ''FCO_PROTECT_BARS'' using errcode = ''P0001''; end if;');
  raise notice 'Đã thêm luật 2 vạch cho bảo vệ thẻ riêng ở %', fn;
end $$;

notify pgrst, 'reload schema';
commit;

-- Kết quả (chỉ đọc): phải là true.
select position('202612270009' in pg_get_functiondef(coalesce(to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)'),
  to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)')))) > 0 as "thẻ riêng cần 2 vạch mới được bảo vệ";
