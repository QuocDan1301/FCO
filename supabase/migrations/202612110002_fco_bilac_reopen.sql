begin;

-- Mở lại sự kiện Bi Lắc (người dùng 2026-12-11: "Ẩn sự kiện đường chuyền siêu sao, thay bằng sự kiện bi lắc đã có sẵn").
-- 202611140009_fco_security_fixes.sql đã thu quyền gọi fco_bilac_play khi ẩn Bi Lắc: trả lại quyền cho người chơi đăng nhập.
-- fco_bilac_config / fco_bilac_claim chưa từng bị thu. Điểm Bi Lắc và quà mốc đã nhận từ đợt tháng 11 giữ nguyên (không reset).
-- Chạy lại được. Ẩn lại sau này: revoke all on function public.fco_bilac_play(integer, text) from public, anon, authenticated;
revoke all on function public.fco_bilac_play(integer, text) from public, anon;
grant execute on function public.fco_bilac_play(integer, text) to authenticated;

commit;