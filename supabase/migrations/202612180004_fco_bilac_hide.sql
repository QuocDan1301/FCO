begin;

-- Ẩn sự kiện Bi Lắc (người dùng 2026-12-18: "ẩn sự kiện bi lắc rồi khởi tạo sự kiện tuyển chọn siêu sao"): game tắt EVENT_BILAC_ENABLED,
-- máy chủ thu quyền gọi fco_bilac_play như lần ẩn 2026-11 (202611140009_fco_security_fixes.sql). Điểm Bi Lắc, quà mốc đã nhận và bảng đua top giữ nguyên.
-- Chạy lại được. Mở lại sau này: chạy lại 202612110002_fco_bilac_reopen.sql (grant execute ... to authenticated).
revoke all on function public.fco_bilac_play(integer, text) from public, anon, authenticated;

commit;

-- Kiểm tra: phải ra false.
select has_function_privilege('authenticated', 'public.fco_bilac_play(integer, text)', 'execute') as nguoi_choi_con_choi_duoc;