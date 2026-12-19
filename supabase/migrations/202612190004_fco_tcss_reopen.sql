begin;

-- MỞ LẠI sự kiện Tuyển chọn siêu sao (người dùng 2026-12-19 "mở lại sự kiện"): trả quyền CHƠI đã thu ở 202612180014_fco_tcss_hide.sql.
-- Game: EVENT_TCSS_ENABLED = true trong src/config.ts. Máy chủ vẫn tự đóng lúc endsAt (0h 24/12, fco_tcss_rules).
-- Chạy lại được. Ẩn lần nữa: chạy lại 202612180014_fco_tcss_hide.sql.
grant execute on function public.fco_tcss_play(integer, boolean, boolean, text[]) to authenticated;

notify pgrst, 'reload schema';

commit;

-- Kiểm tra: phải ra true.
select has_function_privilege('authenticated', 'public.fco_tcss_play(integer, boolean, boolean, text[])', 'execute') as nguoi_choi_choi_duoc;
