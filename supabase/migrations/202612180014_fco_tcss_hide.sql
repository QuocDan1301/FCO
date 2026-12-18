begin;

-- Ẩn sự kiện Tuyển chọn siêu sao (người dùng 2026-12-18 "lệnh ẩn sự kiện tcss"), như ẩn Bi Lắc (202612180004_fco_bilac_hide.sql):
-- máy chủ thu quyền CHƠI (fco_tcss_play) — người chơi không quay thêm lượt được dù còn mở trang cũ. Điểm, lượt, quà mốc, vòng quay, Shop,
-- Tuyển chọn đã có giữ nguyên; các lệnh nhận quà / chọn bộ Thẻ cơ hội đang chờ vẫn chạy để không kẹt quà.
-- Game: đặt EVENT_TCSS_ENABLED = false trong src/config.ts rồi đẩy lên.
-- Chạy lại được. MỞ LẠI: grant execute on function public.fco_tcss_play(integer, boolean, boolean, text[]) to authenticated;
revoke all on function public.fco_tcss_play(integer, boolean, boolean, text[]) from public, anon, authenticated;

notify pgrst, 'reload schema';

commit;

-- Kiểm tra: phải ra false.
select has_function_privilege('authenticated', 'public.fco_tcss_play(integer, boolean, boolean, text[])', 'execute') as nguoi_choi_con_choi_duoc;
