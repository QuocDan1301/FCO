-- Bi Lắc: Giải Phụ / Giải Đặc Biệt của người chơi tính theo ĐÚNG quỹ đang hiện trên màn hình (người dùng 2026-12-13: "Lỗi người chơi trúng mini jp
-- không bằng 10% jp").
-- Lỗi: fco_bilac_play gọi fco_jackpot_tick() TRƯỚC khi lăn bóng. Hàm này chạy bù các nhịp bot từ lần cập nhật quỹ trước tới lúc bấm đá; trong các nhịp
-- đó bot có thể nổ Giải Đặc Biệt (quỹ về 2.000) hoặc Giải Phụ, rồi người chơi mới nhận 10 % của quỹ đã bị ăn. Màn hình vẫn đang hiện quỹ cũ
-- (6 giây hỏi một lần) → ví dụ thật: bot nổ 13.783 FC rồi 1,5 giây sau người chơi trúng Giải Phụ chỉ 245 FC.
-- Sửa: lượt đá dùng quỹ ở lần cập nhật gần nhất (khoá dòng, không chạy bot), cộng phần FC của người chơi, trả thưởng; ghi xong mới chạy bù nhịp bot
-- (bot săn trên quỹ còn lại). Bảng quỹ trả về game là bản sau khi bot chạy. Tỉ lệ bóng, số tiền, giới hạn trúng (202612110008) không đổi.
-- Vá thẳng bản đang chạy (202612110008_fco_bilac_jackpot_daily.sql) bằng pg_get_functiondef + replace. Chạy SAU 202612110008. Chạy lại được.
do $$
declare def text; done text := '/* 202612130001: bot chạy sau lượt đá */';
begin
  def := pg_get_functiondef('public.fco_bilac_play(integer,text)'::regprocedure);
  if position(done in def) > 0 then return; end if;
  if position('  j := public.fco_jackpot_tick();' in def) = 0 or position('  update public.fco_jackpot set pot = j.pot, feed = j.feed where id = 1;' in def) = 0 then
    raise exception 'fco_bilac_play khác bản 202612110008 — chưa vá được';
  end if;
  def := replace(def, '  j := public.fco_jackpot_tick();',
    '  select * into j from public.fco_jackpot where id = 1 for update;  /* 202612130001: quỹ như màn hình, bot chưa chạy */');
  def := replace(def, '  update public.fco_jackpot set pot = j.pot, feed = j.feed where id = 1;',
    '  update public.fco_jackpot set pot = j.pot, feed = j.feed where id = 1;' || chr(10) || '  j := public.fco_jackpot_tick();  ' || done);
  execute def;
end
$$;
-- Quyền như 202612110002_fco_bilac_reopen.sql (Bi Lắc đang mở).
revoke all on function public.fco_bilac_play(integer, text) from public, anon;
grant execute on function public.fco_bilac_play(integer, text) to authenticated;

notify pgrst, 'reload schema';